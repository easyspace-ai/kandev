package backendapp

import (
	"context"
	"fmt"
	"strings"

	settingsmodels "github.com/kandev/kandev/internal/agent/settings/models"
	settingsstore "github.com/kandev/kandev/internal/agent/settings/store"
	designonboarding "github.com/kandev/kandev/internal/design/onboarding"
	"github.com/kandev/kandev/internal/task/models"
	tasksqlite "github.com/kandev/kandev/internal/task/repository/sqlite"
	taskservice "github.com/kandev/kandev/internal/task/service"
)

// designTaskCreatorAdapter creates Kandev tasks on the workspace design workflow.
type designTaskCreatorAdapter struct {
	taskSvc *taskservice.Service
	repo    *tasksqlite.Repository
}

func (a *designTaskCreatorAdapter) CreateDesignTask(
	ctx context.Context, workspaceID, title, description string,
) (string, error) {
	if a.taskSvc == nil || a.repo == nil {
		return "", fmt.Errorf("design task creator not configured")
	}
	workflowID, err := a.repo.EnsureDesignWorkflow(ctx, workspaceID)
	if err != nil {
		return "", fmt.Errorf("ensure design workflow: %w", err)
	}
	task, err := a.taskSvc.CreateTask(ctx, &taskservice.CreateTaskRequest{ //nolint:exhaustruct
		WorkspaceID: workspaceID,
		WorkflowID:  workflowID,
		Title:       title,
		Description: description,
		Origin:      models.TaskOriginManual,
		Metadata:    designTaskLaunchMetadata(ctx, a.taskSvc, workspaceID),
	})
	if err != nil {
		return "", err
	}
	return task.ID, nil
}

func (a *designTaskCreatorAdapter) BindDesignTask(
	ctx context.Context, taskID, projectPath, projectID string,
) error {
	if a.taskSvc == nil {
		return fmt.Errorf("design task creator not configured")
	}
	_, err := a.taskSvc.UpdateTaskMetadata(ctx, taskID, map[string]interface{}{
		models.MetaKeyWorkspacePath: projectPath,
		"design_project_id":         projectID,
	})
	return err
}

// EnsureTaskLaunchDefaults backfills agent_profile_id and executor_id on existing
// design tasks that were created before workspace defaults were configured.
func (a *designTaskCreatorAdapter) EnsureTaskLaunchDefaults(
	ctx context.Context, workspaceID, taskID string,
) error {
	if a.taskSvc == nil || a.repo == nil || taskID == "" {
		return nil
	}
	metadata := designTaskLaunchMetadata(ctx, a.taskSvc, workspaceID)
	if len(metadata) == 0 {
		return nil
	}
	task, err := a.repo.GetTask(ctx, taskID)
	if err != nil || task == nil {
		return err
	}
	patch := make(map[string]interface{})
	for key, value := range metadata {
		if v, ok := task.Metadata[key].(string); !ok || strings.TrimSpace(v) == "" {
			patch[key] = value
		}
	}
	if len(patch) == 0 {
		return nil
	}
	_, err = a.taskSvc.UpdateTaskMetadata(ctx, taskID, patch)
	return err
}

// designWorkspaceListerAdapter finds workspaces with design_workflow_id set.
type designWorkspaceListerAdapter struct {
	taskSvc *taskservice.Service
}

func (a *designWorkspaceListerAdapter) FindFirstDesignWorkspace(ctx context.Context) (string, error) {
	if a.taskSvc == nil {
		return "", nil
	}
	workspaces, err := a.taskSvc.ListWorkspaces(ctx)
	if err != nil {
		return "", err
	}
	for _, ws := range workspaces {
		if ws != nil && ws.DesignWorkflowID != "" {
			return ws.ID, nil
		}
	}
	return "", nil
}

func (a *designWorkspaceListerAdapter) DesignWorkspaceReady(ctx context.Context, workspaceID string) (bool, error) {
	if a.taskSvc == nil || workspaceID == "" {
		return false, nil
	}
	ws, err := a.taskSvc.GetWorkspace(ctx, workspaceID)
	if err != nil || ws == nil {
		return false, err
	}
	if ws.DefaultAgentProfileID == nil {
		return false, nil
	}
	return strings.TrimSpace(*ws.DefaultAgentProfileID) != "", nil
}

// designWorkspaceConfiguratorAdapter stamps default agent profile and executor.
type designWorkspaceConfiguratorAdapter struct {
	taskSvc *taskservice.Service
}

func (a *designWorkspaceConfiguratorAdapter) ConfigureDesignWorkspace(
	ctx context.Context, workspaceID, agentProfileID, executorID string,
) error {
	if a.taskSvc == nil {
		return fmt.Errorf("design workspace configurator not configured")
	}
	_, err := a.taskSvc.UpdateWorkspace(ctx, workspaceID, &taskservice.UpdateWorkspaceRequest{
		DefaultAgentProfileID: &agentProfileID,
		DefaultExecutorID:     &executorID,
	})
	return err
}

// designTaskLaunchMetadata stamps agent_profile_id and executor_id from workspace
// defaults so session.ensure and deferred agent start can resolve profiles.
func designTaskLaunchMetadata(
	ctx context.Context, taskSvc *taskservice.Service, workspaceID string,
) map[string]interface{} {
	if taskSvc == nil || workspaceID == "" {
		return nil
	}
	ws, err := taskSvc.GetWorkspace(ctx, workspaceID)
	if err != nil || ws == nil {
		return nil
	}
	metadata := make(map[string]interface{})
	if ws.DefaultAgentProfileID != nil {
		if id := strings.TrimSpace(*ws.DefaultAgentProfileID); id != "" {
			metadata[models.MetaKeyAgentProfileID] = id
		}
	}
	if ws.DefaultExecutorID != nil {
		if id := strings.TrimSpace(*ws.DefaultExecutorID); id != "" {
			metadata["executor_id"] = id
		}
	}
	if len(metadata) == 0 {
		return nil
	}
	return metadata
}

// designAgentProfileEnsurerAdapter ensures the built-in Design Builder profile exists.
type designAgentProfileEnsurerAdapter struct {
	repo settingsstore.Repository
}

func (a *designAgentProfileEnsurerAdapter) EnsureDesignBuilderProfile(ctx context.Context) (string, error) {
	if a.repo == nil {
		return "", fmt.Errorf("agent settings repository not configured")
	}
	agents, err := a.repo.ListAgents(ctx)
	if err != nil {
		return "", fmt.Errorf("list agents: %w", err)
	}
	if existing, err := designonboarding.FindDesignBuilderProfile(agents, func(agentID string) ([]*settingsmodels.AgentProfile, error) {
		return a.repo.ListAgentProfiles(ctx, agentID)
	}); err != nil {
		return "", err
	} else if existing != "" {
		return existing, nil
	}
	piAgent, err := designonboarding.LookupWhaleAgent(agents)
	if err != nil {
		return "", err
	}
	profile := designonboarding.NewDesignBuilderProfile(piAgent.ID)
	if err := a.repo.CreateAgentProfile(ctx, profile); err != nil {
		return "", fmt.Errorf("create design builder profile: %w", err)
	}
	return profile.ID, nil
}

var _ designonboarding.AgentProfileEnsurer = (*designAgentProfileEnsurerAdapter)(nil)
