package sqlite

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	designmodels "github.com/kandev/kandev/internal/design/models"
)

// CreateProject inserts a design project row.
func (r *Repository) CreateProject(ctx context.Context, project *designmodels.Project) error {
	if project.ID == "" {
		project.ID = uuid.New().String()
	}
	now := time.Now().UTC()
	project.CreatedAt = now
	project.UpdatedAt = now
	if project.Kind == "" {
		project.Kind = designmodels.ProjectKindWebsite
	}
	if project.Template == "" {
		project.Template = "blank"
	}
	if project.Status == "" {
		project.Status = "creating"
	}

	_, err := r.db.ExecContext(ctx, r.db.Rebind(`
		INSERT INTO design_projects (
			id, workspace_id, task_id, name, kind, template, status, status_message,
			project_path, preview_port, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`), project.ID, project.WorkspaceID, project.TaskID, project.Name, string(project.Kind),
		project.Template, project.Status, project.StatusMessage, project.ProjectPath, project.PreviewPort,
		project.CreatedAt, project.UpdatedAt)
	return err
}

// GetProject returns a project by id scoped to workspace when workspaceID is non-empty.
func (r *Repository) GetProject(ctx context.Context, id, workspaceID string) (*designmodels.Project, error) {
	query := `
		SELECT id, workspace_id, task_id, name, kind, template, status, status_message,
		       project_path, preview_port, created_at, updated_at
		FROM design_projects WHERE id = ?
	`
	args := []any{id}
	if workspaceID != "" {
		query += " AND workspace_id = ?"
		args = append(args, workspaceID)
	}
	row := r.ro.QueryRowContext(ctx, r.db.Rebind(query), args...)
	return scanProject(row)
}

// GetProjectByTaskID returns the design project bound to a Kandev task.
func (r *Repository) GetProjectByTaskID(ctx context.Context, taskID string) (*designmodels.Project, error) {
	if taskID == "" {
		return nil, fmt.Errorf("task_id is required")
	}
	row := r.ro.QueryRowContext(ctx, r.ro.Rebind(`
		SELECT id, workspace_id, task_id, name, kind, template, status, status_message,
		       project_path, preview_port, created_at, updated_at
		FROM design_projects WHERE task_id = ?
	`), taskID)
	return scanProject(row)
}

// ListProjects returns projects for a workspace ordered by recency.
func (r *Repository) ListProjects(ctx context.Context, workspaceID string) ([]*designmodels.Project, error) {
	rows, err := r.ro.QueryContext(ctx, r.ro.Rebind(`
		SELECT id, workspace_id, task_id, name, kind, template, status, status_message,
		       project_path, preview_port, created_at, updated_at
		FROM design_projects
		WHERE workspace_id = ?
		ORDER BY updated_at DESC
	`), workspaceID)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()

	var out []*designmodels.Project
	for rows.Next() {
		p, err := scanProject(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// ListRunnableProjectPaths returns distinct project_path values for ready projects.
func (r *Repository) ListRunnableProjectPaths(ctx context.Context) ([]string, error) {
	rows, err := r.ro.QueryContext(ctx, r.ro.Rebind(`
		SELECT DISTINCT project_path FROM design_projects
		WHERE project_path != '' AND status IN ('ready', 'active')
	`))
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var paths []string
	for rows.Next() {
		var path string
		if err := rows.Scan(&path); err != nil {
			return nil, err
		}
		if path = strings.TrimSpace(path); path != "" {
			paths = append(paths, path)
		}
	}
	return paths, rows.Err()
}

// UpdateProjectStatus updates status, optional message, and preview port.
func (r *Repository) UpdateProjectStatus(ctx context.Context, id, status, statusMessage string, previewPort int) error {
	now := time.Now().UTC()
	res, err := r.db.ExecContext(ctx, r.db.Rebind(`
		UPDATE design_projects
		SET status = ?, status_message = ?, preview_port = ?, updated_at = ?
		WHERE id = ?
	`), status, statusMessage, previewPort, now, id)
	if err != nil {
		return err
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		return fmt.Errorf("design project not found: %s", id)
	}
	return nil
}

// SetProjectTaskID binds a Kandev task to the design project.
func (r *Repository) SetProjectTaskID(ctx context.Context, id, taskID string) error {
	now := time.Now().UTC()
	_, err := r.db.ExecContext(ctx, r.db.Rebind(`
		UPDATE design_projects SET task_id = ?, updated_at = ? WHERE id = ?
	`), taskID, now, id)
	return err
}

// DeleteProject removes a design project row.
func (r *Repository) DeleteProject(ctx context.Context, id, workspaceID string) error {
	query := `DELETE FROM design_projects WHERE id = ?`
	args := []any{id}
	if workspaceID != "" {
		query += " AND workspace_id = ?"
		args = append(args, workspaceID)
	}
	res, err := r.db.ExecContext(ctx, r.db.Rebind(query), args...)
	if err != nil {
		return err
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		return fmt.Errorf("design project not found: %s", id)
	}
	return nil
}

type projectScanner interface {
	Scan(dest ...any) error
}

func scanProject(row projectScanner) (*designmodels.Project, error) {
	p := &designmodels.Project{}
	var kind string
	if err := row.Scan(
		&p.ID, &p.WorkspaceID, &p.TaskID, &p.Name, &kind, &p.Template, &p.Status, &p.StatusMessage,
		&p.ProjectPath, &p.PreviewPort, &p.CreatedAt, &p.UpdatedAt,
	); err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("design project not found")
		}
		return nil, err
	}
	p.Kind = designmodels.ProjectKind(kind)
	return p, nil
}
