package datastore

import (
	"context"
	"testing"
)

func TestApplyMigrationIdempotent(t *testing.T) {
	m := NewManager(t.TempDir(), "")
	db, err := m.Open("proj-1")
	if err != nil {
		t.Fatal(err)
	}

	sql := `CREATE TABLE IF NOT EXISTS feeds (
		id TEXT PRIMARY KEY,
		url TEXT NOT NULL
	);`

	first, err := ApplyMigration(context.Background(), db, "0001_init_feeds", sql)
	if err != nil {
		t.Fatal(err)
	}
	if !first.Applied {
		t.Fatal("expected first migration to apply")
	}

	second, err := ApplyMigration(context.Background(), db, "0001_init_feeds", sql)
	if err != nil {
		t.Fatal(err)
	}
	if second.Applied {
		t.Fatal("expected second migration to be no-op")
	}
	if second.Reason != "already_applied" {
		t.Fatalf("unexpected reason: %q", second.Reason)
	}

	schema, err := IntrospectSchema(context.Background(), db)
	if err != nil {
		t.Fatal(err)
	}
	if len(schema.Tables) != 1 || schema.Tables[0].Name != "feeds" {
		t.Fatalf("unexpected schema: %+v", schema.Tables)
	}
}

func TestApplyMigrationRejectsInvalidID(t *testing.T) {
	m := NewManager(t.TempDir(), "")
	db, err := m.Open("proj-2")
	if err != nil {
		t.Fatal(err)
	}
	_, err = ApplyMigration(context.Background(), db, "bad id!", "SELECT 1")
	if err == nil {
		t.Fatal("expected invalid migration_id error")
	}
}
