package projectdata_test

import (
	"database/sql"
	"os"
	"path/filepath"
	"testing"

	"github.com/kandev/kandev/internal/design/projectdata"
	_ "github.com/mattn/go-sqlite3"
)

func TestEnsureProjectDataSeedsSocialMediaTablesFromDashboardSpec(t *testing.T) {
	dir := t.TempDir()
	writeDashboardProjectMeta(t, dir)

	dashDir := filepath.Join(dir, projectdata.DataDirName, projectdata.DashboardsSubdir)
	if err := os.MkdirAll(dashDir, 0o755); err != nil {
		t.Fatal(err)
	}
	spec := []byte(`{
  "title": "多平台自媒体运营数据大屏",
  "panels": [{
    "id": "kpi",
    "query": "SELECT SUM(followers) AS total FROM platform_stats",
    "binding": { "query": "SELECT SUM(followers) AS total FROM platform_stats" }
  }, {
    "id": "fan",
    "query": "SELECT age_range, SUM(count) AS total FROM fan_age GROUP BY age_range"
  }]
}`)
	if err := os.WriteFile(filepath.Join(dashDir, "main.json"), spec, 0o644); err != nil {
		t.Fatal(err)
	}

	if err := projectdata.EnsureProjectData(dir); err != nil {
		t.Fatal(err)
	}

	for _, file := range []string{
		"002_social_media_dashboard.sql",
		"003_fan_demographics.sql",
	} {
		if _, err := os.Stat(filepath.Join(dir, projectdata.DataDirName, projectdata.MigrationsSubdir, file)); err != nil {
			t.Fatalf("expected migration %s: %v", file, err)
		}
	}

	db, err := sql.Open("sqlite3", filepath.Join(dir, projectdata.DataDirName, projectdata.AppDBFileName))
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()

	var count int
	if err := db.QueryRow(`SELECT COUNT(*) FROM platform_stats`).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if count != 5 {
		t.Fatalf("platform_stats rows = %d, want 5", count)
	}
	if err := db.QueryRow(`SELECT COUNT(*) FROM fan_age`).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if count != 12 {
		t.Fatalf("fan_age rows = %d, want 12", count)
	}
}

func writeDashboardProjectMeta(t *testing.T, dir string) {
	t.Helper()
	metaDir := filepath.Join(dir, ".luckable")
	if err := os.MkdirAll(metaDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(metaDir, "project.json"), []byte(`{"templateId":"dashboard"}`), 0o644); err != nil {
		t.Fatal(err)
	}
}
