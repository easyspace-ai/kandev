package tools

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/kandev/kandev/internal/design/datastore"
	designfs "github.com/kandev/kandev/internal/design/fs"
	designmodels "github.com/kandev/kandev/internal/design/models"
	"github.com/kandev/kandev/internal/design/projectdata"
	_ "github.com/mattn/go-sqlite3"
)

// ProjectLookup resolves a design project from a Kandev task ID.
type ProjectLookup interface {
	GetProjectByTaskID(ctx context.Context, taskID string) (*designmodels.Project, error)
}

// Result is returned by design agent tool handlers.
type Result struct {
	Success bool   `json:"success"`
	Output  string `json:"output,omitempty"`
	Error   string `json:"error,omitempty"`
}

// Executor runs design agent tools scoped to a task's design project.
type Executor struct {
	lookup ProjectLookup
}

// NewExecutor constructs a design tool executor.
func NewExecutor(lookup ProjectLookup) *Executor {
	return &Executor{lookup: lookup}
}

func (e *Executor) resolveProject(ctx context.Context, taskID string) (*designmodels.Project, error) {
	if e == nil || e.lookup == nil {
		return nil, fmt.Errorf("design tools not configured")
	}
	if taskID == "" {
		return nil, fmt.Errorf("task_id is required")
	}
	project, err := e.lookup.GetProjectByTaskID(ctx, taskID)
	if err != nil {
		return nil, err
	}
	if project.ProjectPath == "" {
		return nil, fmt.Errorf("design project has no project_path")
	}
	return project, nil
}

func resolveFilePath(projectRoot, rel string) (string, error) {
	normalized := designfs.NormalizeToolPath(projectRoot, rel, "vite-react")
	return designfs.SafeJoin(projectRoot, normalized)
}

// ReadFile reads a file from the design project directory.
func (e *Executor) ReadFile(ctx context.Context, taskID, path string) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	if strings.TrimSpace(path) == "" {
		return Result{Success: false, Error: "path is required"}
	}
	full, err := resolveFilePath(project.ProjectPath, path)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	info, err := os.Stat(full)
	if err != nil {
		if os.IsNotExist(err) {
			return Result{Success: false, Error: fmt.Sprintf("file not found: %q", path)}
		}
		return Result{Success: false, Error: err.Error()}
	}
	if info.IsDir() {
		return Result{Success: false, Error: fmt.Sprintf("path is a directory: %q", path)}
	}
	data, err := os.ReadFile(full)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	return Result{Success: true, Output: string(data)}
}

// WriteFile writes a file in the design project directory.
func (e *Executor) WriteFile(ctx context.Context, taskID, path, content string) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	if strings.TrimSpace(path) == "" {
		return Result{Success: false, Error: "path is required"}
	}
	full, err := resolveFilePath(project.ProjectPath, path)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	return Result{Success: true, Output: fmt.Sprintf("Wrote %s", path)}
}

// ListFiles lists files in the design project tree.
func (e *Executor) ListFiles(ctx context.Context, taskID, subPath string) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	root := project.ProjectPath
	if strings.TrimSpace(subPath) != "" {
		var joinErr error
		root, joinErr = resolveFilePath(project.ProjectPath, subPath)
		if joinErr != nil {
			return Result{Success: false, Error: joinErr.Error()}
		}
		info, statErr := os.Stat(root)
		if statErr != nil {
			return Result{Success: false, Error: statErr.Error()}
		}
		if !info.IsDir() {
			root = filepath.Dir(root)
		}
	}
	files := collectRelativeFiles(root, project.ProjectPath)
	if len(files) == 0 {
		return Result{Success: true, Output: "(empty project)"}
	}
	return Result{Success: true, Output: strings.Join(files, "\n")}
}

func collectRelativeFiles(root, projectRoot string) []string {
	var files []string
	_ = filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
		if err != nil || info.IsDir() {
			return nil
		}
		rel, relErr := filepath.Rel(projectRoot, path)
		if relErr != nil {
			return nil
		}
		rel = filepath.ToSlash(rel)
		for _, skip := range []string{"node_modules", ".git", "dist", ".cache"} {
			if rel == skip || strings.HasPrefix(rel, skip+"/") {
				return nil
			}
		}
		files = append(files, rel)
		return nil
	})
	return files
}

// RunCommand runs npm/pnpm/yarn install or build in the design project directory.
func (e *Executor) RunCommand(ctx context.Context, taskID, command string) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	return runProjectCommand(ctx, project.ProjectPath, command)
}

// DataSchema introspects SQLite schema for project data.
func (e *Executor) DataSchema(ctx context.Context, taskID string) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	db, err := openProjectDB(project.ProjectPath)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	defer func() { _ = db.Close() }()
	schema, err := datastore.IntrospectSchema(ctx, db)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	out, _ := json.Marshal(schema)
	return Result{Success: true, Output: string(out)}
}

// DataQuery runs a read-only SQL query against project data.
func (e *Executor) DataQuery(ctx context.Context, taskID, sqlText string) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	db, err := openProjectDB(project.ProjectPath)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	defer func() { _ = db.Close() }()
	result, err := datastore.RunQuery(ctx, db, datastore.QueryOptions{SQL: sqlText})
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	out, _ := json.Marshal(result)
	return Result{Success: true, Output: string(out)}
}

// DataMigrate applies a named SQL migration to project data.
func (e *Executor) DataMigrate(ctx context.Context, taskID, migrationID, sqlText string) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	db, err := openProjectDB(project.ProjectPath)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	defer func() { _ = db.Close() }()
	result, err := datastore.ApplyMigration(ctx, db, migrationID, sqlText)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	out, _ := json.Marshal(result)
	msg := "Migration applied"
	if !result.Applied {
		msg = "Migration already applied (no-op)"
	}
	return Result{Success: true, Output: msg + ": " + string(out)}
}

// ExportPPT is a Phase 5 stub.
func (e *Executor) ExportPPT(_ context.Context, _ string) Result {
	return Result{Success: false, Error: "design_export_ppt is not implemented yet (Phase 5)"}
}

func openProjectDB(projectPath string) (*sql.DB, error) {
	dbPath := filepath.Join(projectPath, projectdata.DataDirName, projectdata.AppDBFileName)
	return sql.Open("sqlite3", dbPath+"?_foreign_keys=1&_journal_mode=WAL")
}
