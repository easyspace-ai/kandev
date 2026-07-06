package projectdata_test

import (
	"database/sql"
	"os"
	"path/filepath"
	"testing"

	"github.com/kandev/kandev/internal/design/projectdata"
	_ "github.com/mattn/go-sqlite3"
)

func TestEnsureDashboardSeedCreatesTables(t *testing.T) {
	dir := t.TempDir()
	if err := projectdata.EnsureDashboardSeed(dir); err != nil {
		t.Fatal(err)
	}
	dbPath := filepath.Join(dir, projectdata.DataDirName, projectdata.AppDBFileName)
	db, err := sql.Open("sqlite3", dbPath)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()

	var count int
	if err := db.QueryRow(`SELECT COUNT(*) FROM orders`).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if count != 5 {
		t.Fatalf("orders count = %d, want 5", count)
	}

	dashPath := filepath.Join(dir, projectdata.DataDirName, projectdata.DashboardsSubdir, "main.json")
	if _, err := os.Stat(dashPath); err != nil {
		t.Fatal(err)
	}

	if err := projectdata.EnsureDashboardSeed(dir); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(`SELECT COUNT(*) FROM orders`).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if count != 5 {
		t.Fatalf("idempotent seed changed row count: %d", count)
	}
}
