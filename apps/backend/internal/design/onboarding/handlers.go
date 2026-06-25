package onboarding

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/common/logger"
)

// RegisterRoutes mounts design onboarding endpoints.
func RegisterRoutes(router *gin.RouterGroup, svc *Service, _ *logger.Logger) {
	if svc == nil {
		return
	}
	router.GET("/onboarding-state", func(c *gin.Context) {
		state, err := svc.GetState(c.Request.Context())
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
			return
		}
		c.JSON(http.StatusOK, state)
	})
	router.POST("/onboarding/complete", func(c *gin.Context) {
		var req CompleteRequest
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{jsonKeyError: err.Error()})
			return
		}
		state, err := svc.Complete(c.Request.Context(), req)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{jsonKeyError: err.Error()})
			return
		}
		c.JSON(http.StatusOK, state)
	})
}
