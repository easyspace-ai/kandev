package jobs_test

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/kandev/kandev/internal/design/jobs"
	"gopkg.in/yaml.v3"
)

func TestWriteRoutine(t *testing.T) {
	dir := t.TempDir()
	def := jobs.RoutineDefinition{
		ID:     "hourly-sync",
		Cron:   "0 * * * *",
		JobID:  "sync-orders",
		Enable: true,
	}
	if err := jobs.WriteRoutine(dir, def); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "data", "routines", "hourly-sync.yaml")
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var got jobs.RoutineDefinition
	if err := yaml.Unmarshal(raw, &got); err != nil {
		t.Fatal(err)
	}
	if got.JobID != "sync-orders" || got.Cron != "0 * * * *" || !got.Enable {
		t.Fatalf("unexpected routine: %+v", got)
	}
}

func TestWriteRoutineRejectsInvalidID(t *testing.T) {
	err := jobs.WriteRoutine(t.TempDir(), jobs.RoutineDefinition{
		ID:    "../bad",
		Cron:  "* * * * *",
		JobID: "x",
	})
	if err == nil {
		t.Fatal("expected error for invalid id")
	}
}
