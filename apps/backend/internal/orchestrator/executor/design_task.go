package executor

import (
	"context"

	v1 "github.com/kandev/kandev/pkg/api/v1"
)

// resolveDesignMcpMode returns McpModeDesign when the task belongs to the
// workspace design workflow.
func (e *Executor) resolveDesignMcpMode(ctx context.Context, task *v1.Task) string {
	if task == nil || task.WorkflowID == "" || task.WorkspaceID == "" {
		return ""
	}
	ws, err := e.repo.GetWorkspace(ctx, task.WorkspaceID)
	if err != nil || ws == nil || ws.DesignWorkflowID == "" {
		return ""
	}
	if task.WorkflowID == ws.DesignWorkflowID {
		return McpModeDesign
	}
	return ""
}
