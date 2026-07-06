package handlers

import (
	"context"
	"encoding/json"

	designtools "github.com/kandev/kandev/internal/design/tools"
	ws "github.com/kandev/kandev/pkg/websocket"
)

type designToolPayload struct {
	TaskID      string `json:"task_id"`
	Path        string `json:"path"`
	Content     string `json:"content"`
	Command     string `json:"command"`
	SQL         string `json:"sql"`
	MigrationID string `json:"migration_id"`
	JobID       string `json:"job_id"`
	RoutineID   string `json:"routine_id"`
	Cron        string `json:"cron"`
	Enable      string `json:"enable"`
}

func (h *Handlers) handleDesignTool(
	ctx context.Context,
	msg *ws.Message,
	run func(*designtools.Executor, string, designToolPayload) designtools.Result,
) (*ws.Message, error) {
	if h.designTools == nil {
		return ws.NewError(msg.ID, msg.Action, ws.ErrorCodeInternalError, "Design tools not configured", nil)
	}
	var payload designToolPayload
	if err := json.Unmarshal(msg.Payload, &payload); err != nil {
		return ws.NewError(msg.ID, msg.Action, ws.ErrorCodeBadRequest, "Invalid payload: "+err.Error(), nil)
	}
	if payload.TaskID == "" {
		return ws.NewError(msg.ID, msg.Action, ws.ErrorCodeValidation, "task_id is required", nil)
	}
	if !h.isDesignWorkflowTask(ctx, payload.TaskID) {
		return ws.NewError(msg.ID, msg.Action, ws.ErrorCodeValidation, "task is not a design workflow task", nil)
	}
	result := run(h.designTools, payload.TaskID, payload)
	return ws.NewResponse(msg.ID, msg.Action, result)
}

func (h *Handlers) isDesignWorkflowTask(ctx context.Context, taskID string) bool {
	if h.taskSvc == nil {
		return false
	}
	task, err := h.taskSvc.GetTask(ctx, taskID)
	if err != nil || task == nil || task.WorkflowID == "" || task.WorkspaceID == "" {
		return false
	}
	ws, err := h.taskSvc.GetWorkspace(ctx, task.WorkspaceID)
	if err != nil || ws == nil || ws.DesignWorkflowID == "" {
		return false
	}
	return task.WorkflowID == ws.DesignWorkflowID
}

func (h *Handlers) handleDesignReadFile(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, p designToolPayload) designtools.Result {
		return exec.ReadFile(ctx, taskID, p.Path)
	})
}

func (h *Handlers) handleDesignWriteFile(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, p designToolPayload) designtools.Result {
		return exec.WriteFile(ctx, taskID, p.Path, p.Content)
	})
}

func (h *Handlers) handleDesignListFiles(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, p designToolPayload) designtools.Result {
		return exec.ListFiles(ctx, taskID, p.Path)
	})
}

func (h *Handlers) handleDesignRunCommand(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, p designToolPayload) designtools.Result {
		return exec.RunCommand(ctx, taskID, p.Command)
	})
}

func (h *Handlers) handleDesignDataSchema(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, _ designToolPayload) designtools.Result {
		return exec.DataSchema(ctx, taskID)
	})
}

func (h *Handlers) handleDesignDataQuery(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, p designToolPayload) designtools.Result {
		return exec.DataQuery(ctx, taskID, p.SQL)
	})
}

func (h *Handlers) handleDesignDataMigrate(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, p designToolPayload) designtools.Result {
		return exec.DataMigrate(ctx, taskID, p.MigrationID, p.SQL)
	})
}

func (h *Handlers) handleDesignExportPPT(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, _ designToolPayload) designtools.Result {
		return exec.ExportPPT(ctx, taskID)
	})
}

func (h *Handlers) handleDesignListJobs(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, _ designToolPayload) designtools.Result {
		return exec.ListJobs(ctx, taskID)
	})
}

func (h *Handlers) handleDesignRunJob(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, p designToolPayload) designtools.Result {
		return exec.RunJob(ctx, taskID, p.JobID)
	})
}

func (h *Handlers) handleDesignCreateRoutine(ctx context.Context, msg *ws.Message) (*ws.Message, error) {
	return h.handleDesignTool(ctx, msg, func(exec *designtools.Executor, taskID string, p designToolPayload) designtools.Result {
		enable := p.Enable == "" || p.Enable == "true"
		return exec.CreateRoutine(ctx, taskID, p.RoutineID, p.Cron, p.JobID, enable)
	})
}
