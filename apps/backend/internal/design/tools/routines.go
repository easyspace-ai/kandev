package tools

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"gopkg.in/yaml.v3"
)

// CreateRoutine writes a scheduled routine YAML under data/routines/.
func (e *Executor) CreateRoutine(ctx context.Context, taskID, routineID, cron, jobID string, enable bool) Result {
	project, err := e.resolveProject(ctx, taskID)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	routineID = strings.TrimSpace(routineID)
	cron = strings.TrimSpace(cron)
	jobID = strings.TrimSpace(jobID)
	if routineID == "" {
		return Result{Success: false, Error: "routine_id is required"}
	}
	if cron == "" {
		return Result{Success: false, Error: "cron is required"}
	}
	if jobID == "" {
		return Result{Success: false, Error: "job_id is required"}
	}

	dir := filepath.Join(project.ProjectPath, "data", "routines")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return Result{Success: false, Error: err.Error()}
	}

	payload := map[string]any{
		"id":     routineID,
		"cron":   cron,
		"job_id": jobID,
		"enable": enable,
	}
	raw, err := yaml.Marshal(payload)
	if err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	filename := routineID + ".yaml"
	full := filepath.Join(dir, filename)
	if err := os.WriteFile(full, raw, 0o644); err != nil {
		return Result{Success: false, Error: err.Error()}
	}
	rel := filepath.ToSlash(filepath.Join("data", "routines", filename))
	return Result{Success: true, Output: fmt.Sprintf("Wrote routine %s (cron=%s job_id=%s enable=%v)", rel, cron, jobID, enable)}
}
