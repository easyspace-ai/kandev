package handlers

import (
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/design/fs"
)

func registerFileRoutes(router *gin.RouterGroup, h *Handler) {
	router.GET("/projects/:id/files", h.listFiles)
	router.GET("/projects/:id/files/*path", h.readFile)
	router.PUT("/projects/:id/files/*path", h.writeFile)
}

func (h *Handler) listFiles(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	paths := collectProjectFiles(project.ProjectPath)
	c.JSON(http.StatusOK, paths)
}

func collectProjectFiles(root string) []string {
	entries := make(map[string]struct{})
	_ = filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return nil
		}
		rel, relErr := filepath.Rel(root, path)
		if relErr != nil || rel == "." {
			return nil
		}
		rel = filepath.ToSlash(rel)
		for _, skip := range []string{"node_modules", ".git", "dist", ".cache"} {
			if rel == skip || strings.HasPrefix(rel, skip+"/") {
				if info.IsDir() {
					return filepath.SkipDir
				}
				return nil
			}
		}
		entries[rel] = struct{}{}
		return nil
	})
	out := make([]string, 0, len(entries))
	for p := range entries {
		full, joinErr := fs.SafeJoin(root, p)
		if joinErr != nil {
			continue
		}
		info, statErr := os.Stat(full)
		if statErr != nil {
			continue
		}
		if info.IsDir() {
			out = append(out, p+"/")
		} else {
			out = append(out, p)
		}
	}
	if out == nil {
		out = []string{}
	}
	return out
}

func (h *Handler) readFile(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	rel := strings.TrimPrefix(c.Param("path"), "/")
	full, joinErr := fs.SafeJoin(project.ProjectPath, rel)
	if joinErr != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": joinErr.Error()})
		return
	}
	data, readErr := os.ReadFile(full)
	if readErr != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: "file not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"path": rel, "content": string(data)})
}

func (h *Handler) writeFile(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	rel := strings.TrimPrefix(c.Param("path"), "/")
	var body struct {
		Content string `json:"content"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: err.Error()})
		return
	}
	full, joinErr := fs.SafeJoin(project.ProjectPath, rel)
	if joinErr != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": joinErr.Error()})
		return
	}
	if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	if err := os.WriteFile(full, []byte(body.Content), 0o644); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"path": rel, "ok": true})
}

// unused import guard for io in case of future streaming
var _ = io.Discard
