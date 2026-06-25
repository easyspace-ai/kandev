package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/design/devserver"
	designmodels "github.com/kandev/kandev/internal/design/models"
)

func registerDevServerRoutes(router *gin.RouterGroup, h *Handler) {
	router.GET("/projects/:id/dev-server/status", h.devServerStatus)
	router.POST("/projects/:id/dev-server/start", h.startDevServer)
	router.POST("/projects/:id/dev-server/stop", h.stopDevServer)
	router.POST("/projects/:id/dev-server/restart", h.restartDevServer)
}

func (h *Handler) devServerStatus(c *gin.Context) {
	wsID := workspaceID(c)
	projectID := c.Param("id")
	if _, err := h.svc.GetProject(c.Request.Context(), wsID, projectID); err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	st := h.svc.DevServerStatus(projectID)
	c.JSON(http.StatusOK, gin.H{
		"status":         lifecycleStatus(st),
		"devServer":      st,
		jsonKeyPreview:   (&designmodels.Project{ID: projectID}).PreviewURL(),
		"status_message": st.ExitErr,
	})
}

func lifecycleStatus(st devserver.DevServerStatus) string {
	if st.Healthy {
		return projectStatusRunning
	}
	if st.Running || st.Starting {
		return "starting"
	}
	return projectStatusIdle
}

func (h *Handler) startDevServer(c *gin.Context) {
	wsID := workspaceID(c)
	projectID := c.Param("id")
	ds, err := h.svc.StartDevServer(c.Request.Context(), wsID, projectID)
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"running":      true,
		"port":         ds.Port,
		jsonKeyPreview: (&designmodels.Project{ID: projectID}).PreviewURL(),
	})
}

func (h *Handler) stopDevServer(c *gin.Context) {
	wsID := workspaceID(c)
	projectID := c.Param("id")
	if err := h.svc.StopDevServer(c.Request.Context(), wsID, projectID); err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *Handler) restartDevServer(c *gin.Context) {
	wsID := workspaceID(c)
	if err := h.svc.RestartDevServer(c.Request.Context(), wsID, c.Param("id")); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	projectID := c.Param("id")
	c.JSON(http.StatusOK, gin.H{
		"ok":           true,
		jsonKeyPreview: (&designmodels.Project{ID: projectID}).PreviewURL(),
	})
}
