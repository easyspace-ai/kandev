// Package sqlite persists design workspace projects.
package sqlite

import (
	"fmt"

	"github.com/jmoiron/sqlx"

	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/db"
)

// Repository provides SQLite storage for design projects.
type Repository struct {
	db      *sqlx.DB
	ro      *sqlx.DB
	log     *logger.Logger
	migrate *db.MigrateLogger
}

// NewWithDB creates a design repository on existing database connections.
func NewWithDB(writer, reader *sqlx.DB, log *logger.Logger) (*Repository, error) {
	repo := &Repository{
		db:      writer,
		ro:      reader,
		log:     log,
		migrate: db.NewMigrateLogger(writer, log),
	}
	if err := repo.initSchema(); err != nil {
		return nil, fmt.Errorf("init design schema: %w", err)
	}
	return repo, nil
}

func (r *Repository) initSchema() error {
	if _, err := r.db.Exec(`
		CREATE TABLE IF NOT EXISTS design_projects (
			id TEXT PRIMARY KEY,
			workspace_id TEXT NOT NULL,
			task_id TEXT DEFAULT '',
			name TEXT NOT NULL,
			kind TEXT NOT NULL DEFAULT 'website',
			template TEXT NOT NULL DEFAULT 'blank',
			status TEXT NOT NULL DEFAULT 'creating',
			project_path TEXT NOT NULL,
			preview_port INTEGER DEFAULT 0,
			created_at TIMESTAMP NOT NULL,
			updated_at TIMESTAMP NOT NULL
		)
	`); err != nil {
		return err
	}
	r.migrate.Apply("design_projects.kind", `ALTER TABLE design_projects ADD COLUMN kind TEXT NOT NULL DEFAULT 'website'`)
	r.migrate.Apply("design_projects.status_message", `ALTER TABLE design_projects ADD COLUMN status_message TEXT NOT NULL DEFAULT ''`)
	r.migrate.Apply(
		"design_projects.idx_workspace",
		`CREATE INDEX IF NOT EXISTS idx_design_projects_workspace ON design_projects(workspace_id)`,
	)
	return nil
}
