package handlers

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/design/jobs"
)

func registerJobRoutes(router *gin.RouterGroup, h *Handler) {
	router.GET("/projects/:id/jobs", h.listJobs)
	router.POST("/projects/:id/jobs/:jobId/run", h.runJob)
	router.GET("/projects/:id/routines", h.listRoutines)
}

func (h *Handler) listJobs(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	list, err := jobs.NewExecutor(project.ProjectPath).ListJobs()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	if list == nil {
		list = []jobs.JobDefinition{}
	}
	c.JSON(http.StatusOK, gin.H{"jobs": list})
}

func (h *Handler) runJob(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	jobID := c.Param("jobId")
	if err := jobs.NewExecutor(project.ProjectPath).Run(c.Request.Context(), jobID); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"job_id":  jobID,
		"message": "job " + jobID + " completed",
	})
}

func (h *Handler) listRoutines(c *gin.Context) {
	project, err := h.svc.GetProject(c.Request.Context(), workspaceID(c), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{jsonKeyError: errMsgProjectNotFound})
		return
	}
	list, err := jobs.NewScheduler(project.ProjectPath).ListRoutines()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
		return
	}
	if list == nil {
		list = []jobs.RoutineDefinition{}
	}
	c.JSON(http.StatusOK, gin.H{"routines": list})
}
