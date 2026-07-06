package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/common/logger"
	designmodels "github.com/kandev/kandev/internal/design/models"
	"github.com/kandev/kandev/internal/design/service"
)

// Handler serves /api/v1/design/* HTTP routes.
type Handler struct {
	svc *service.Service
	log *logger.Logger
}

// NewHandler constructs design HTTP handlers.
func NewHandler(svc *service.Service, log *logger.Logger) *Handler {
	return &Handler{svc: svc, log: log}
}

// RegisterRoutes mounts design API routes on the router group.
func RegisterRoutes(router *gin.RouterGroup, h *Handler) {
	router.GET("/templates", h.listTemplates)
	router.GET("/projects", h.listProjects)
	router.POST("/projects", h.createProject)
	router.GET("/projects/:id", h.getProject)
	router.DELETE("/projects/:id", h.deleteProject)
	registerDevServerRoutes(router, h)
	registerFileRoutes(router, h)
	registerPreviewRoutes(router, h)
	registerDashboardRoutes(router, h)
	registerVisualEditRoutes(router, h)
	registerDataRoutes(router, h)
	registerJobRoutes(router, h)
}

func workspaceID(c *gin.Context) string {
	return c.Query("workspaceId")
}

func (h *Handler) listTemplates(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"templates": h.svc.ListTemplates()})
}

func (h *Handler) listProjects(c *gin.Context) {
	wsID := workspaceID(c)
	if wsID == "" {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: "workspaceId is required"})
		return
	}
	projects, err := h.svc.ListProjects(c.Request.Context(), wsID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	if projects == nil {
		projects = []*designmodels.Project{}
	}
	out := make([]projectResponse, len(projects))
	for i, p := range projects {
		syncProjectDevStatus(h.svc, p)
		out[i] = projectWithPreview(p)
	}
	c.JSON(http.StatusOK, gin.H{"projects": out})
}

func (h *Handler) createProject(c *gin.Context) {
	wsID := workspaceID(c)
	if wsID == "" {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: "workspaceId is required"})
		return
	}
	var req struct {
		Name       string `json:"name"`
		TemplateID string `json:"templateId"`
		Kind       string `json:"kind"`
		Prompt     string `json:"prompt"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: err.Error()})
		return
	}
	project, err := h.svc.CreateProject(c.Request.Context(), service.CreateProjectRequest{
		WorkspaceID: wsID,
		Name:        req.Name,
		TemplateID:  req.TemplateID,
		Kind:        designmodels.ProjectKind(req.Kind),
		Prompt:      req.Prompt,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.JSON(http.StatusCreated, projectWithPreview(project))
}

func (h *Handler) getProject(c *gin.Context) {
	wsID := workspaceID(c)
	project, err := h.svc.GetProject(c.Request.Context(), wsID, c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	syncProjectDevStatus(h.svc, project)
	c.JSON(http.StatusOK, projectWithPreview(project))
}

func (h *Handler) deleteProject(c *gin.Context) {
	wsID := workspaceID(c)
	if err := h.svc.DeleteProject(c.Request.Context(), wsID, c.Param("id")); err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}
