package design

import (
	"github.com/gin-gonic/gin"
	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design/handlers"
	"github.com/kandev/kandev/internal/design/onboarding"
	"github.com/kandev/kandev/internal/design/service"
)

// Services bundles design feature services for route registration.
type Services struct {
	Core       *service.Service
	Onboarding *onboarding.Service
}

// RegisterAllRoutes mounts /api/v1/design/* handlers.
func RegisterAllRoutes(router *gin.RouterGroup, svcs *Services, log *logger.Logger) {
	if svcs == nil || svcs.Core == nil {
		return
	}
	h := handlers.NewHandler(svcs.Core, log)
	handlers.RegisterRoutes(router, h)
	if svcs.Onboarding != nil {
		onboarding.RegisterRoutes(router, svcs.Onboarding, log)
	}
}
