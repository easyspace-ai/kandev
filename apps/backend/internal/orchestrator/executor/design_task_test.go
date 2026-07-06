package executor

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/jmoiron/sqlx"
	"github.com/kandev/kandev/internal/db"
	officesqlite "github.com/kandev/kandev/internal/office/repository/sqlite"
	"github.com/kandev/kandev/internal/task/models"
	"github.com/kandev/kandev/internal/task/repository"
	tasksqlite "github.com/kandev/kandev/internal/task/repository/sqlite"
	"github.com/kandev/kandev/internal/worktree"
	v1 "github.com/kandev/kandev/pkg/api/v1"
)

func TestResolveDesignMcpMode_DesignWorkflowTask(t *testing.T) {
	ctx := context.Background()
	repo, cleanup := newDesignMcpModeTestRepo(t)
	defer cleanup()

	now := time.Now().UTC()
	ws := &models.Workspace{ID: "ws-design", Name: "Design", CreatedAt: now, UpdatedAt: now}
	if err := repo.CreateWorkspace(ctx, ws); err != nil {
		t.Fatalf("CreateWorkspace: %v", err)
	}
	workflowID, err := repo.EnsureDesignWorkflow(ctx, ws.ID)
	if err != nil {
		t.Fatalf("EnsureDesignWorkflow: %v", err)
	}

	e := &Executor{repo: repo}
	task := &v1.Task{ID: "task-1", WorkspaceID: ws.ID, WorkflowID: workflowID}
	if got := e.resolveDesignMcpMode(ctx, task); got != McpModeDesign {
		t.Fatalf("resolveDesignMcpMode() = %q, want %q", got, McpModeDesign)
	}
}

func TestResolveDesignMcpMode_NonDesignWorkflow(t *testing.T) {
	ctx := context.Background()
	repo, cleanup := newDesignMcpModeTestRepo(t)
	defer cleanup()

	now := time.Now().UTC()
	ws := &models.Workspace{ID: "ws-kanban", Name: "Kanban", CreatedAt: now, UpdatedAt: now}
	if err := repo.CreateWorkspace(ctx, ws); err != nil {
		t.Fatalf("CreateWorkspace: %v", err)
	}
	if _, err := repo.EnsureDesignWorkflow(ctx, ws.ID); err != nil {
		t.Fatalf("EnsureDesignWorkflow: %v", err)
	}

	e := &Executor{repo: repo}
	task := &v1.Task{ID: "task-2", WorkspaceID: ws.ID, WorkflowID: "other-workflow"}
	if got := e.resolveDesignMcpMode(ctx, task); got != "" {
		t.Fatalf("resolveDesignMcpMode() = %q, want empty", got)
	}
}

func newDesignMcpModeTestRepo(t *testing.T) (*tasksqlite.Repository, func()) {
	t.Helper()
	tmpDir := t.TempDir()
	dbConn, err := db.OpenSQLite(filepath.Join(tmpDir, "test.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	sqlxDB := sqlx.NewDb(dbConn, "sqlite3")
	repo, cleanup, err := repository.Provide(sqlxDB, sqlxDB, nil)
	if err != nil {
		t.Fatalf("provide repo: %v", err)
	}
	if _, err := worktree.NewSQLiteStore(sqlxDB, sqlxDB); err != nil {
		t.Fatalf("worktree store: %v", err)
	}
	if _, err := officesqlite.NewWithDB(sqlxDB, sqlxDB, nil); err != nil {
		t.Fatalf("office migrations: %v", err)
	}
	return repo, func() {
		_ = sqlxDB.Close()
		_ = cleanup()
	}
}
