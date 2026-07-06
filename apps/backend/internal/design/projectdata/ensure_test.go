package projectdata_test

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/kandev/kandev/internal/design/projectdata"
)

func TestEnsureProjectDataKeepsInlineValuesDashboardAndSeedsSocialMedia(t *testing.T) {
	dir := t.TempDir()
	writeDashboardProjectMeta(t, dir)

	dashDir := filepath.Join(dir, projectdata.DataDirName, projectdata.DashboardsSubdir)
	if err := os.MkdirAll(dashDir, 0o755); err != nil {
		t.Fatal(err)
	}
	inline := []byte(`{"title":"自媒体多平台运营数据看板","panels":[{"id":"kpi","query":"SELECT SUM(followers) AS total FROM platform_stats"}]}`)
	if err := os.WriteFile(filepath.Join(dashDir, "main.json"), inline, 0o644); err != nil {
		t.Fatal(err)
	}

	if err := projectdata.EnsureProjectData(dir); err != nil {
		t.Fatal(err)
	}

	raw, err := os.ReadFile(filepath.Join(dashDir, "main.json"))
	if err != nil {
		t.Fatal(err)
	}
	if string(raw) != string(inline) {
		t.Fatalf("expected custom dashboard spec to be preserved")
	}
	if _, err := os.Stat(filepath.Join(dir, projectdata.DataDirName, projectdata.MigrationsSubdir, "002_social_media_dashboard.sql")); err != nil {
		t.Fatalf("expected social media migration: %v", err)
	}
}
