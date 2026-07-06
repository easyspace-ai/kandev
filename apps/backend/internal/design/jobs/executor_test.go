package jobs_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/kandev/kandev/internal/design/jobs"
)

func TestExecutorRunHTTPFetch(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()

	dir := t.TempDir()
	jobsDir := filepath.Join(dir, "data", "jobs")
	if err := os.MkdirAll(jobsDir, 0o755); err != nil {
		t.Fatal(err)
	}
	yaml := []byte("id: sync-mock\nsteps:\n  - type: http_fetch\n    config:\n      url: " + srv.URL + "\n      output: data/mock.json\n")
	if err := os.WriteFile(filepath.Join(jobsDir, "sync-mock.yaml"), yaml, 0o644); err != nil {
		t.Fatal(err)
	}

	exec := jobs.NewExecutor(dir)
	if err := exec.Run(context.Background(), "sync-mock"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(dir, "data", "mock.json")); err != nil {
		t.Fatal(err)
	}
}
