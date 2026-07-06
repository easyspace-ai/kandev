package handlers

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/design/datastore"
	designmodels "github.com/kandev/kandev/internal/design/models"
	"github.com/kandev/kandev/internal/design/previewdata"
)

const luckableDataAPIHeader = "X-Luckable-Data-Api"

// RegisterLuckableDataRoutes mounts /__luckable/data/* for @luckable/data preview clients.
func RegisterLuckableDataRoutes(router gin.IRouter, h *Handler) {
	group := router.Group("/__luckable/data")
	group.POST("/token", h.luckableDataToken)
	group.POST("/schema", h.luckableDataSchema)
	group.GET("/schema", h.luckableDataSchema)
	group.POST("/query", h.luckableDataQuery)
}

func (h *Handler) luckableDataToken(c *gin.Context) {
	projectID := luckableProjectID(c)
	if projectID == "" {
		var body struct {
			ProjectID string `json:"projectId"`
		}
		_ = c.ShouldBindJSON(&body)
		projectID = strings.TrimSpace(body.ProjectID)
	}
	if projectID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"ok":    false,
			"error": gin.H{"code": "PARAMS_INVALID", "message": "project id is required"},
		})
		return
	}
	token, err := previewdata.MintToken(projectID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"token": token, "expiresIn": 900})
}

func (h *Handler) luckableDataSchema(c *gin.Context) {
	project, ok := h.luckableAuthorizedProject(c)
	if !ok {
		return
	}
	db, err := openProjectDB(project.ProjectPath)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, luckableErr("INTERNAL", err.Error()))
		return
	}
	defer func() { _ = db.Close() }()
	schema, err := datastore.IntrospectSchema(c.Request.Context(), db)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, luckableErr("INTERNAL", err.Error()))
		return
	}
	tables := make([]gin.H, 0, len(schema.Tables))
	for _, table := range schema.Tables {
		cols := make([]gin.H, 0, len(table.Columns))
		for _, col := range table.Columns {
			cols = append(cols, gin.H{
				"name":       col.Name,
				"type":       col.Type,
				"nullable":   col.Nullable,
				"primaryKey": col.PrimaryKey,
			})
		}
		tables = append(tables, gin.H{
			"name":     table.Name,
			"rowCount": table.RowCount,
			"columns":  cols,
		})
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "tables": tables})
}

func (h *Handler) luckableDataQuery(c *gin.Context) {
	project, ok := h.luckableAuthorizedProject(c)
	if !ok {
		return
	}
	var req struct {
		SQL       string `json:"sql"`
		Params    []any  `json:"params"`
		RowCap    int    `json:"row_cap"`
		TimeoutMs int    `json:"timeout_ms"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, luckableErr("PARAMS_INVALID", err.Error()))
		return
	}
	db, err := openProjectDB(project.ProjectPath)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, luckableErr("INTERNAL", err.Error()))
		return
	}
	defer func() { _ = db.Close() }()
	result, err := datastore.RunQuery(c.Request.Context(), db, datastore.QueryOptions{
		SQL:       req.SQL,
		Params:    req.Params,
		RowCap:    req.RowCap,
		TimeoutMs: req.TimeoutMs,
	})
	if err != nil {
		c.JSON(http.StatusBadRequest, luckableErr("SYNTAX", err.Error()))
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"ok":        true,
		"rows":      result.Rows,
		"rowCount":  result.RowCount,
		"fields":    result.Fields,
		"truncated": result.Truncated,
	})
}

func (h *Handler) luckableAuthorizedProject(c *gin.Context) (*designmodels.Project, bool) {
	if c.GetHeader(luckableDataAPIHeader) != "1" {
		c.JSON(http.StatusBadRequest, luckableErr("PARAMS_INVALID", "Missing or wrong X-Luckable-Data-Api header (expected '1')"))
		return nil, false
	}
	projectID := luckableProjectID(c)
	authHeader := c.GetHeader("Authorization")
	if authHeader == "" || !strings.HasPrefix(authHeader, "Bearer ") {
		c.JSON(http.StatusUnauthorized, luckableErr("UNAUTHORIZED", "missing bearer token"))
		return nil, false
	}
	tokenProjectID, err := previewdata.ParseProjectID(strings.TrimPrefix(authHeader, "Bearer "))
	if err != nil {
		c.JSON(http.StatusUnauthorized, luckableErr("UNAUTHORIZED", "invalid token"))
		return nil, false
	}
	if projectID != "" && projectID != tokenProjectID {
		c.JSON(http.StatusUnauthorized, luckableErr("UNAUTHORIZED", "project id mismatch"))
		return nil, false
	}
	projectID = tokenProjectID
	project, err := h.svc.Repo().GetProject(c.Request.Context(), projectID, "")
	if err != nil {
		c.JSON(http.StatusNotFound, luckableErr("NOT_FOUND", errMsgProjectNotFound))
		return nil, false
	}
	return project, true
}

func luckableProjectID(c *gin.Context) string {
	if id := strings.TrimSpace(c.GetHeader("x-luckable-project-id")); id != "" {
		return id
	}
	return strings.TrimSpace(c.GetHeader("X-Luckable-Project-Id"))
}

func luckableErr(code, message string) gin.H {
	return gin.H{
		"ok":    false,
		"error": gin.H{"code": code, "message": message},
	}
}
