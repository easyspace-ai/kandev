package tools

import (
	"context"
	"encoding/json"

	"github.com/kandev/kandev/internal/design/jobs"
)

// ListJobs returns job definitions from data/jobs.
func (e *Executor) ListJobs(ctx context.Context, taskID string) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	list, err := jobs.NewExecutor(project.ProjectPath).ListJobs()
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	raw, err := json.MarshalIndent(list, "", "  ")
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	return Result{Success: true, Output: string(raw)}
}

// RunJob executes a data/jobs pipeline by id.
func (e *Executor) RunJob(ctx context.Context, taskID, jobID string) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	if err := jobs.NewExecutor(project.ProjectPath).Run(ctx, jobID); err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	return Result{Success: true, Output: "job " + jobID + " completed"}
}
