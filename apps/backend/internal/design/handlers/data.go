package handlers

import (
	"context"
	"database/sql"
	"net/http"
	"path/filepath"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/design/datastore"
	"github.com/kandev/kandev/internal/design/projectdata"
	_ "github.com/mattn/go-sqlite3"
)

func registerDataRoutes(router *gin.RouterGroup, h *Handler) {
	router.GET("/projects/:id/data/schema", h.dataSchema)
	router.POST("/projects/:id/data/query", h.dataQuery)
	router.GET("/projects/:id/data/migrations", h.dataMigrations)
}

func openProjectDB(projectPath string) (*sql.DB, error) {
	dbPath := filepath.Join(projectPath, projectdata.DataDirName, projectdata.AppDBFileName)
	return sql.Open("sqlite3", dbPath+"?_foreign_keys=1&_journal_mode=WAL")
}

func (h *Handler) dataSchema(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	db, err := openProjectDB(project.ProjectPath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	defer func() { _ = db.Close() }()
	schema, err := datastore.IntrospectSchema(c.Request.Context(), db)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.JSON(http.StatusOK, schema)
}

func (h *Handler) dataQuery(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	var req struct {
		SQL string `json:"sql"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: err.Error()})
		return
	}
	db, err := openProjectDB(project.ProjectPath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	defer func() { _ = db.Close() }()
	result, err := datastore.RunQuery(c.Request.Context(), db, datastore.QueryOptions{SQL: req.SQL})
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.JSON(http.StatusOK, result)
}

func (h *Handler) dataMigrations(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	db, err := openProjectDB(project.ProjectPath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	defer func() { _ = db.Close() }()
	rows, err := listAppliedMigrations(c.Request.Context(), db)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"migrations": rows})
}

func listAppliedMigrations(ctx context.Context, db *sql.DB) ([]map[string]string, error) {
	result, err := db.QueryContext(ctx, `SELECT migration_id, sql_hash FROM _luckable_migrations ORDER BY migration_id`)
	if err != nil {
		return []map[string]string{}, nil
	}
	defer func() { _ = result.Close() }()
	var out []map[string]string
	for result.Next() {
		var id, hash string
		if err := result.Scan(&id, &hash); err != nil {
			return nil, err
		}
		out = append(out, map[string]string{"migration_id": id, "sql_hash": hash})
	}
	if out == nil {
		out = []map[string]string{}
	}
	return out, result.Err()
}
