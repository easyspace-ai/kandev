// Package design provides the Design workspace runtime (projects, preview, data).
package design

import (
	"github.com/jmoiron/sqlx"

	"github.com/kandev/kandev/internal/common/logger"
	designsqlite "github.com/kandev/kandev/internal/design/repository/sqlite"
)

// Provide creates the design SQLite repository.
func Provide(writer, reader *sqlx.DB, log *logger.Logger) (*designsqlite.Repository, func() error, error) {
	repo, err := designsqlite.NewWithDB(writer, reader, log)
	if err != nil {
		return nil, nil, err
	}
	return repo, func() error { return nil }, nil
}
