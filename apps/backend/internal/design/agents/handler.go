package agents

import (
	"context"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	settingsmodels "github.com/kandev/kandev/internal/agent/settings/models"
	settingsstore "github.com/kandev/kandev/internal/agent/settings/store"
	"github.com/kandev/kandev/internal/common/logger"
)

// Service lists and updates design-scoped agent profiles.
type Service struct {
	repo   settingsstore.Repository
	seeder *Seeder
	log    *logger.Logger
}

func NewService(repo settingsstore.Repository, log *logger.Logger) *Service {
	return &Service{repo: repo, seeder: NewSeeder(repo), log: log}
}

// RegisterRoutes mounts /api/v1/design/workspaces/:wsId/agents and /agents/:id.
func RegisterRoutes(group *gin.RouterGroup, svc *Service, _ *logger.Logger) {
	if svc == nil {
		return
	}
	h := &handler{svc: svc}
	group.GET("/workspaces/:wsId/agents", h.listAgents)
	group.GET("/agents/:id", h.getAgent)
	group.PATCH("/agents/:id", h.patchAgent)
}

type handler struct {
	svc *Service
}

func (h *handler) listAgents(c *gin.Context) {
	agents, err := h.svc.ListWorkspaceAgents(c.Request.Context(), c.Param("wsId"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"agents": agents})
}

func (h *handler) getAgent(c *gin.Context) {
	profile, err := h.svc.GetAgent(c.Request.Context(), c.Param("id"))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"agent": profile})
}

type patchAgentRequest struct {
	Name          *string `json:"name"`
	Icon          *string `json:"icon"`
	SkillIDs      *string `json:"skill_ids"`
	DesiredSkills *string `json:"desired_skills"`
	CustomPrompt  *string `json:"custom_prompt"`
}

func (h *handler) patchAgent(c *gin.Context) {
	var req patchAgentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	profile, err := h.svc.PatchAgent(c.Request.Context(), c.Param("id"), req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"agent": profile})
}

func (s *Service) ListWorkspaceAgents(ctx context.Context, workspaceID string) ([]*settingsmodels.AgentProfile, error) {
	if err := s.EnsureSeeded(ctx, workspaceID); err != nil {
		return nil, err
	}
	whaleAgent, err := s.seeder.lookupWhaleAgent(ctx)
	if err != nil {
		return nil, err
	}
	return s.seeder.listWorkspaceProfiles(ctx, whaleAgent.ID, workspaceID)
}

// EnsureSeeded upserts missing built-in design agent profiles for a workspace.
func (s *Service) EnsureSeeded(ctx context.Context, workspaceID string) error {
	return s.seeder.EnsureSeeded(ctx, workspaceID)
}

func (s *Service) GetAgent(ctx context.Context, profileID string) (*settingsmodels.AgentProfile, error) {
	if s.repo == nil {
		return nil, fmt.Errorf("design agents service not configured")
	}
	return s.repo.GetAgentProfile(ctx, profileID)
}

func (s *Service) PatchAgent(ctx context.Context, profileID string, req patchAgentRequest) (*settingsmodels.AgentProfile, error) {
	profile, err := s.repo.GetAgentProfile(ctx, profileID)
	if err != nil {
		return nil, err
	}
	if req.Name != nil {
		profile.Name = *req.Name
	}
	if req.Icon != nil {
		profile.Icon = *req.Icon
	}
	if req.SkillIDs != nil {
		profile.SkillIDs = *req.SkillIDs
	}
	if req.DesiredSkills != nil {
		profile.DesiredSkills = *req.DesiredSkills
	}
	if req.CustomPrompt != nil {
		profile.CustomPrompt = *req.CustomPrompt
	}
	if err := s.repo.UpdateAgentProfile(ctx, profile); err != nil {
		return nil, err
	}
	return profile, nil
}

// EnsureBuiltInAgents upserts built-in design agent profiles for a workspace.
func (s *Service) EnsureBuiltInAgents(ctx context.Context, workspaceID string) (map[string]string, error) {
	return s.seeder.EnsureBuiltInAgents(ctx, workspaceID)
}
