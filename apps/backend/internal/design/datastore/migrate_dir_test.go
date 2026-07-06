package datastore

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

func TestApplyMigrationsFromDir(t *testing.T) {
	dir := t.TempDir()
	migrationsDir := filepath.Join(dir, "migrations")
	if err := os.MkdirAll(migrationsDir, 0o755); err != nil {
		t.Fatal(err)
	}
	sql := `CREATE TABLE IF NOT EXISTS feeds (id TEXT PRIMARY KEY);`
	if err := os.WriteFile(filepath.Join(migrationsDir, "0001_init_feeds.sql"), []byte(sql), 0o644); err != nil {
		t.Fatal(err)
	}

	m := NewManager(t.TempDir(), "")
	db, err := m.Open("proj-migrate-dir")
	if err != nil {
		t.Fatal(err)
	}

	applied, err := ApplyMigrationsFromDir(context.Background(), db, migrationsDir)
	if err != nil {
		t.Fatal(err)
	}
	if applied != 1 {
		t.Fatalf("applied = %d, want 1", applied)
	}

	appliedAgain, err := ApplyMigrationsFromDir(context.Background(), db, migrationsDir)
	if err != nil {
		t.Fatal(err)
	}
	if appliedAgain != 0 {
		t.Fatalf("second pass applied = %d, want 0", appliedAgain)
	}
}
