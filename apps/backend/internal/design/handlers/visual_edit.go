package handlers

import (
	"fmt"
	"net/http"
	"os"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/design/visualedit"
)

func registerVisualEditRoutes(router *gin.RouterGroup, h *Handler) {
	router.POST("/projects/:id/visual-edit/direct-save", h.directSave)
	router.POST("/projects/:id/visual-edit/enable-source-mapping", h.enableSourceMapping)
}

func (h *Handler) directSave(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}

	var body struct {
		SourceLocation visualedit.SourceLocation `json:"sourceLocation"`
		Changes        []visualedit.Change       `json:"changes"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: "invalid JSON body"})
		return
	}

	loc := body.SourceLocation
	if loc.File == "" || loc.Line < 1 || loc.Col < 0 {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: "invalid sourceLocation"})
		return
	}
	if len(body.Changes) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: "changes must be a non-empty array"})
		return
	}

	for i, ch := range body.Changes {
		if ch.Type != "text" && ch.Type != "style" {
			c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: "changes[" + strconv.Itoa(i) + "].type must be text or style"})
			return
		}
	}

	result, err := visualedit.ApplyDirectSave(project.ProjectPath, loc, body.Changes)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}

	status := http.StatusOK
	if !result.Success && len(result.Applied) > 0 {
		status = http.StatusMultiStatus
	}
	c.JSON(status, gin.H{"data": result})
}

func (h *Handler) enableSourceMapping(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}

	pkgJSON := fmt.Sprintf("%s/package.json", project.ProjectPath)
	if _, err := os.Stat(pkgJSON); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: "project not scaffolded"})
		return
	}

	if _, err := visualedit.EnsureSourceAnnotationsPlugin(project.ProjectPath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: "failed to install source annotations plugin"})
		return
	}
	if _, err := visualedit.EnsurePlatformViteConfig(project.ProjectPath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: "failed to write platform vite config"})
		return
	}

	if err := h.svc.RestartDevServer(c.Request.Context(), workspaceID(c), project.ID); err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{jsonKeyError: err.Error()})
		return
	}

	// Wait briefly for dev server to become healthy again.
	deadline := time.Now().Add(45 * time.Second)
	for time.Now().Before(deadline) {
		st := h.svc.DevServerStatus(project.ID)
		if st.Healthy {
			break
		}
		time.Sleep(500 * time.Millisecond)
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"success": true,
			"preview": project.PreviewURL(),
		},
	})
}
