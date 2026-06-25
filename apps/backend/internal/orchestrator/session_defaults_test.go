package orchestrator

import (
	"context"
	"testing"
	"time"

	"github.com/kandev/kandev/internal/orchestrator/executor"
	"github.com/kandev/kandev/internal/task/models"
	v1 "github.com/kandev/kandev/pkg/api/v1"
)

func TestEnsureSession_BackfillsTaskMetadataFromWorkspace(t *testing.T) {
	ctx := context.Background()
	repo := setupTestRepo(t)
	taskRepo := newMockTaskRepo()
	agentMgr := &mockAgentManager{
		launchAgentFunc: func(_ context.Context, _ *executor.LaunchAgentRequest) (*executor.LaunchAgentResponse, error) {
			return &executor.LaunchAgentResponse{AgentExecutionID: "exec-1"}, nil
		},
	}
	svc := createTestServiceWithScheduler(repo, newMockStepGetter(), taskRepo, agentMgr)

	now := time.Now().UTC()
	profileID := "ws-profile"
	executorID := models.ExecutorIDLocal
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
	if err := repo.CreateWorkflow(ctx, &models.Workflow{
		ID: "wf1", WorkspaceID: ws.ID, Name: "Design Default", CreatedAt: now, UpdatedAt: now,
	}); err != nil {
		t.Fatalf("create workflow: %v", err)
	}
	if err := repo.CreateTask(ctx, &models.Task{
		ID: "task1", WorkspaceID: ws.ID, WorkflowID: "wf1", Title: "Design project",
		CreatedAt: now, UpdatedAt: now,
	}); err != nil {
		t.Fatalf("create task: %v", err)
	}
	taskRepo.tasks["task1"] = &v1.Task{ID: "task1", WorkspaceID: ws.ID}

	if _, err := svc.EnsureSession(ctx, "task1"); err != nil {
		t.Fatalf("EnsureSession: %v", err)
	}

	task, err := repo.GetTask(ctx, "task1")
	if err != nil {
		t.Fatalf("GetTask: %v", err)
	}
	if got := task.Metadata[models.MetaKeyAgentProfileID]; got != profileID {
		t.Fatalf("backfilled agent_profile_id = %v, want %q", got, profileID)
	}
	if got := task.Metadata["executor_id"]; got != executorID {
		t.Fatalf("backfilled executor_id = %v, want %q", got, executorID)
	}
}
