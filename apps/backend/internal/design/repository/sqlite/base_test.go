package sqlite

import (
	"context"
	"testing"

	"github.com/jmoiron/sqlx"
	_ "github.com/mattn/go-sqlite3"

	kandevdb "github.com/kandev/kandev/internal/db"
	designmodels "github.com/kandev/kandev/internal/design/models"
)

func TestInitSchemaAddsKindColumn(t *testing.T) {
	db, err := sqlx.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })

	_, err = db.Exec(`
		CREATE TABLE design_projects (
			id TEXT PRIMARY KEY,
			workspace_id TEXT NOT NULL,
			task_id TEXT DEFAULT '',
			name TEXT NOT NULL,
			template TEXT NOT NULL DEFAULT 'blank',
			status TEXT NOT NULL DEFAULT 'creating',
			project_path TEXT NOT NULL,
			preview_port INTEGER DEFAULT 0,
			created_at TIMESTAMP NOT NULL,
			updated_at TIMESTAMP NOT NULL
		)
	`)
	if err != nil {
		t.Fatal(err)
	}

	repo := &Repository{db: db, ro: db, migrate: kandevdb.NewMigrateLogger(db, nil)}
	if err := repo.initSchema(); err != nil {
		t.Fatal(err)
	}

	project := &designmodels.Project{
		WorkspaceID: "ws-1",
		Name:        "Legacy row",
		Kind:        designmodels.ProjectKindWebsite,
		ProjectPath: t.TempDir(),
	}
	if err := repo.CreateProject(context.Background(), project); err != nil {
		t.Fatal(err)
	}

	var kind string
	if err := db.Get(&kind, `SELECT kind FROM design_projects WHERE id = ?`, project.ID); err != nil {
		t.Fatal(err)
	}
	if kind != string(designmodels.ProjectKindWebsite) {
		t.Fatalf("kind = %q, want website", kind)
	}
}
