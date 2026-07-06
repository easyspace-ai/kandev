package handlers

import (
	"encoding/json"
	"net/http"
	"os"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/design/dashboard"
)

func registerDashboardRoutes(router *gin.RouterGroup, h *Handler) {
	router.GET("/projects/:id/dashboards", h.listDashboards)
	router.GET("/projects/:id/dashboards/:name", h.getDashboard)
	router.PUT("/projects/:id/dashboards/:name", h.putDashboard)
}

func (h *Handler) dashboardStore() *dashboard.Store {
	return dashboard.NewStore(h.svc.ProjectBase())
}

func (h *Handler) listDashboards(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	names, err := h.dashboardStore().List(project.ProjectPath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	if names == nil {
		names = []string{}
	}
	c.JSON(http.StatusOK, gin.H{"dashboards": names})
}

func (h *Handler) getDashboard(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	spec, err := h.dashboardStore().Get(project.ProjectPath, c.Param("name"))
	if err != nil {
		if os.IsNotExist(err) {
			c.JSON(http.StatusNotFound, gin.H{jsonKeyError: "dashboard not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.Data(http.StatusOK, "application/json", spec)
}

func (h *Handler) putDashboard(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	raw, err := c.GetRawData()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: err.Error()})
		return
	}
	if !json.Valid(raw) {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: "invalid JSON"})
		return
	}
	name := c.Param("name")
	if err := h.dashboardStore().Put(project.ProjectPath, name, json.RawMessage(raw)); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "name": name})
}
