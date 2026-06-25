package orchestrator

import (
	"context"
	"strings"
	"time"

	"github.com/kandev/kandev/internal/task/models"
	"go.uber.org/zap"
)

func workspaceLaunchDefaults(ws *models.Workspace) (agentProfileID, executorID string) {
	if ws == nil {
		return "", ""
	}
	if ws.DefaultAgentProfileID != nil {
		agentProfileID = strings.TrimSpace(*ws.DefaultAgentProfileID)
	}
	if ws.DefaultExecutorID != nil {
		executorID = strings.TrimSpace(*ws.DefaultExecutorID)
	}
	return agentProfileID, executorID
}

// fillSessionDefaultsFromWorkspace applies workspace defaults to empty session launch fields.
func (s *Service) fillSessionDefaultsFromWorkspace(
	ctx context.Context, workspaceID, agentProfileID, executorID string,
) (string, string) {
	if workspaceID == "" {
		return agentProfileID, executorID
	}
	ws, err := s.repo.GetWorkspace(ctx, workspaceID)
	if err != nil || ws == nil {
		return agentProfileID, executorID
	}
	wsAgent, wsExec := workspaceLaunchDefaults(ws)
	if agentProfileID == "" {
		agentProfileID = wsAgent
	}
	if executorID == "" {
		executorID = wsExec
	}
	return agentProfileID, executorID
}

// backfillTaskLaunchMetadata merges resolved launch defaults into task metadata
// when missing. Best-effort for existing design tasks opened via session.ensure.
func (s *Service) backfillTaskLaunchMetadata(
	ctx context.Context, taskID, agentProfileID, executorID string,
) {
	if taskID == "" || (agentProfileID == "" && executorID == "") {
		return
	}
	dbTask, err := s.repo.GetTask(ctx, taskID)
	if err != nil || dbTask == nil {
		return
	}
	metadata := dbTask.Metadata
	if metadata == nil {
		metadata = make(map[string]interface{})
	}
	changed := false
	if agentProfileID != "" {
		if v, ok := metadata[models.MetaKeyAgentProfileID].(string); !ok || strings.TrimSpace(v) == "" {
			metadata[models.MetaKeyAgentProfileID] = agentProfileID
			changed = true
		}
	}
	if executorID != "" {
		if v, ok := metadata["executor_id"].(string); !ok || strings.TrimSpace(v) == "" {
			metadata["executor_id"] = executorID
			changed = true
		}
	}
	if !changed {
		return
	}
	dbTask.Metadata = metadata
	dbTask.UpdatedAt = time.Now().UTC()
	if err := s.repo.UpdateTask(ctx, dbTask); err != nil {
		s.logger.Warn("failed to backfill task launch metadata",
			zap.String("task_id", taskID),
			zap.Error(err))
	}
}
