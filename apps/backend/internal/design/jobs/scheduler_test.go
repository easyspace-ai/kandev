package jobs_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/kandev/kandev/internal/design/jobs"
)

func TestSchedulerTickDueCron(t *testing.T) {
	dir := t.TempDir()
	routinesDir := filepath.Join(dir, "data", "routines")
	if err := os.MkdirAll(routinesDir, 0o755); err != nil {
		t.Fatal(err)
	}
	yaml := []byte("id: hourly-sync\nenable: true\ncron: \"0 * * * *\"\njob_id: sync\n")
	if err := os.WriteFile(filepath.Join(routinesDir, "hourly.yaml"), yaml, 0o644); err != nil {
		t.Fatal(err)
	}
	jobsDir := filepath.Join(dir, "data", "jobs")
	if err := os.MkdirAll(jobsDir, 0o755); err != nil {
		t.Fatal(err)
	}
	jobYAML := []byte("id: sync\nsteps:\n  - type: transform\n")
	if err := os.WriteFile(filepath.Join(jobsDir, "sync.yaml"), jobYAML, 0o644); err != nil {
		t.Fatal(err)
	}

	sched := jobs.NewScheduler(dir)
	ref := time.Date(2026, 6, 25, 14, 0, 0, 0, time.UTC)
	if err := sched.TickDueAt(context.Background(), ref); err != nil {
		t.Fatal(err)
	}
	// Second tick same hour should not re-run.
	if err := sched.TickDueAt(context.Background(), ref.Add(30*time.Second)); err != nil {
		t.Fatal(err)
	}
}

func TestListRoutines(t *testing.T) {
	dir := t.TempDir()
	routinesDir := filepath.Join(dir, "data", "routines")
	if err := os.MkdirAll(routinesDir, 0o755); err != nil {
		t.Fatal(err)
	}
	yaml := []byte("id: nightly\ncron: \"0 2 * * *\"\njob_id: sync\nenable: true\n")
	if err := os.WriteFile(filepath.Join(routinesDir, "nightly.yaml"), yaml, 0o644); err != nil {
		t.Fatal(err)
	}

	list, err := jobs.NewScheduler(dir).ListRoutines()
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 1 || list[0].ID != "nightly" || list[0].JobID != "sync" {
		t.Fatalf("routines = %+v", list)
	}
}

func TestCronDue(t *testing.T) {
	t.Parallel()
	ref := time.Date(2026, 6, 25, 14, 30, 0, 0, time.UTC)
	due, err := jobs.CronDue("30 14 * * *", ref, time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	if !due {
		t.Fatal("expected cron due")
	}
}
