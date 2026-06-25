package backendapp

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/jmoiron/sqlx"
	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/db"
	"github.com/kandev/kandev/internal/events/bus"
	officesqlite "github.com/kandev/kandev/internal/office/repository/sqlite"
	"github.com/kandev/kandev/internal/task/models"
	"github.com/kandev/kandev/internal/task/repository"
	tasksqlite "github.com/kandev/kandev/internal/task/repository/sqlite"
	taskservice "github.com/kandev/kandev/internal/task/service"
	"github.com/kandev/kandev/internal/worktree"
)

type noopEventBus struct{}

func (noopEventBus) Publish(context.Context, string, *bus.Event) error { return nil }
func (noopEventBus) Subscribe(string, bus.EventHandler) (bus.Subscription, error) {
	return nil, nil
}
func (noopEventBus) QueueSubscribe(string, string, bus.EventHandler) (bus.Subscription, error) {
	return nil, nil
}
func (noopEventBus) Request(context.Context, string, *bus.Event, time.Duration) (*bus.Event, error) {
	return nil, nil
}
func (noopEventBus) Close()            {}
func (noopEventBus) IsConnected() bool { return true }

func setupDesignAdapterTest(t *testing.T) (*designTaskCreatorAdapter, *tasksqlite.Repository) {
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
	t.Cleanup(func() {
		_ = sqlxDB.Close()
		_ = cleanup()
	})

	log, err := logger.NewLogger(logger.LoggingConfig{Level: "error", Format: "console"})
	if err != nil {
		t.Fatalf("logger: %v", err)
	}
	svc := taskservice.NewService(taskservice.Repos{
		Workspaces:   repo,
		Tasks:        repo,
		TaskRepos:    repo,
		Workflows:    repo,
		RepoEntities: repo,
		Executors:    repo,
		Sessions:     repo,
	}, noopEventBus{}, log, taskservice.RepositoryDiscoveryConfig{})

	return &designTaskCreatorAdapter{taskSvc: svc, repo: repo}, repo
}

func TestCreateDesignTask_InheritsWorkspaceLaunchDefaults(t *testing.T) {
	ctx := context.Background()
	adapter, repo := setupDesignAdapterTest(t)
	now := time.Now().UTC()

	profileID := "agent-profile-1"
	executorID := models.ExecutorIDLocalDocker
	ws := &models.Workspace{
		ID:                    "ws-design",
		Name:                  "Design",
		DefaultAgentProfileID: &profileID,
		DefaultExecutorID:     &executorID,
		CreatedAt:             now,
		UpdatedAt:             now,
	}
	if err := repo.CreateWorkspace(ctx, ws); err != nil {
		t.Fatalf("create workspace: %v", err)
	}

	taskID, err := adapter.CreateDesignTask(ctx, ws.ID, "Landing Page", "Build a landing page")
	if err != nil {
		t.Fatalf("CreateDesignTask: %v", err)
	}

	task, err := repo.GetTask(ctx, taskID)
	if err != nil {
		t.Fatalf("GetTask: %v", err)
	}
	if got := task.Metadata[models.MetaKeyAgentProfileID]; got != profileID {
		t.Fatalf("agent_profile_id = %v, want %q", got, profileID)
	}
	if got := task.Metadata["executor_id"]; got != executorID {
		t.Fatalf("executor_id = %v, want %q", got, executorID)
	}
}

func TestEnsureTaskLaunchDefaults_BackfillsExistingTask(t *testing.T) {
	ctx := context.Background()
	adapter, repo := setupDesignAdapterTest(t)
	now := time.Now().UTC()

	profileID := "agent-profile-legacy"
	executorID := models.ExecutorIDLocal
	ws := &models.Workspace{
		ID:                    "ws-design-legacy",
		Name:                  "Design Legacy",
		DefaultAgentProfileID: &profileID,
		DefaultExecutorID:     &executorID,
		CreatedAt:             now,
		UpdatedAt:             now,
	}
	if err := repo.CreateWorkspace(ctx, ws); err != nil {
		t.Fatalf("create workspace: %v", err)
	}
	workflowID, err := repo.EnsureDesignWorkflow(ctx, ws.ID)
	if err != nil {
		t.Fatalf("EnsureDesignWorkflow: %v", err)
	}
	task := &models.Task{
		ID:          "task-legacy",
		WorkspaceID: ws.ID,
		WorkflowID:  workflowID,
		Title:       "Legacy",
		Priority:    "medium",
		CreatedAt:   now,
		UpdatedAt:   now,
	}
	if err := repo.CreateTask(ctx, task); err != nil {
		t.Fatalf("CreateTask: %v", err)
	}

	if err := adapter.EnsureTaskLaunchDefaults(ctx, ws.ID, task.ID); err != nil {
		t.Fatalf("EnsureTaskLaunchDefaults: %v", err)
	}

	got, err := repo.GetTask(ctx, task.ID)
	if err != nil {
		t.Fatalf("GetTask: %v", err)
	}
	if got.Metadata[models.MetaKeyAgentProfileID] != profileID {
		t.Fatalf("agent_profile_id = %v, want %q", got.Metadata[models.MetaKeyAgentProfileID], profileID)
	}
	if got.Metadata["executor_id"] != executorID {
		t.Fatalf("executor_id = %v, want %q", got.Metadata["executor_id"], executorID)
	}
}
