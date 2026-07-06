package agents

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/google/uuid"
	settingsmodels "github.com/kandev/kandev/internal/agent/settings/models"
	settingsstore "github.com/kandev/kandev/internal/agent/settings/store"
	designonboarding "github.com/kandev/kandev/internal/design/onboarding"
)

// SeedSpec describes a built-in design agent profile.
type SeedSpec struct {
	Slug        string
	Name        string
	Icon        string
	Role        settingsmodels.AgentRole
	SkillSlugs  []string
	Description string
}

// BuiltInSeeds returns the four default design agent roles.
func BuiltInSeeds() []SeedSpec {
	return []SeedSpec{
		{
			Slug: "design-website", Name: "Website Builder", Icon: "🌐",
			Role:        settingsmodels.AgentRoleDesignWebsite,
			SkillSlugs:  []string{"website-layout", "component-spec", "design-workflow"},
			Description: "Enterprise websites and landing pages.",
		},
		{
			Slug: "design-modular", Name: "Modular Site Designer", Icon: "🧩",
			Role:        settingsmodels.AgentRoleDesignModular,
			SkillSlugs:  []string{"component-spec", "design-workflow"},
			Description: "Editable modular page composition.",
		},
		{
			Slug: "design-dashboard", Name: "Dashboard Designer", Icon: "📊",
			Role:        settingsmodels.AgentRoleDesignDashboard,
			SkillSlugs:  []string{"ecommerce-dashboard", "design-workflow"},
			Description: "Data-driven dashboards with PlyDB queries.",
		},
		{
			Slug: "design-ppt", Name: "PPT Designer", Icon: "📽️",
			Role:        settingsmodels.AgentRoleDesignPPT,
			SkillSlugs:  []string{"design-workflow"},
			Description: "Presentation design (stub until PPT panel ships).",
		},
	}
}

// DefaultAgentSlugForTemplate maps scaffold template ids to a built-in design agent slug.
func DefaultAgentSlugForTemplate(templateID string) string {
	switch strings.TrimSpace(templateID) {
	case "dashboard":
		return "design-dashboard"
	case "website", "landing", "admin":
		return "design-website"
	case "fullstack":
		return "design-modular"
	default:
		return "design-website"
	}
}

// Seeder upserts built-in design agent profiles for a workspace.
type Seeder struct {
	repo settingsstore.Repository
}

func NewSeeder(repo settingsstore.Repository) *Seeder {
	return &Seeder{repo: repo}
}

// EnsureSeeded upserts missing built-in design agent profiles for a workspace.
func (s *Seeder) EnsureSeeded(ctx context.Context, workspaceID string) error {
	_, err := s.EnsureBuiltInAgents(ctx, workspaceID)
	return err
}

// EnsureBuiltInAgents creates missing design agent profiles and returns slug→profileID map.
func (s *Seeder) EnsureBuiltInAgents(ctx context.Context, workspaceID string) (map[string]string, error) {
	if s.repo == nil || strings.TrimSpace(workspaceID) == "" {
		return nil, fmt.Errorf("design agent seeder not configured")
	}
	whaleAgent, err := s.lookupWhaleAgent(ctx)
	if err != nil {
		return nil, err
	}
	existing, err := s.listWorkspaceProfiles(ctx, whaleAgent.ID, workspaceID)
	if err != nil {
		return nil, err
	}
	byRole := map[settingsmodels.AgentRole]string{}
	for _, profile := range existing {
		if profile != nil && profile.Role != "" {
			byRole[profile.Role] = profile.ID
		}
	}
	out := make(map[string]string, len(BuiltInSeeds()))
	for _, spec := range BuiltInSeeds() {
		if id := byRole[spec.Role]; id != "" {
			out[spec.Slug] = id
			continue
		}
		profile := newDesignAgentProfile(whaleAgent.ID, workspaceID, spec)
		if err := s.repo.CreateAgentProfile(ctx, profile); err != nil {
			return nil, fmt.Errorf("create design agent %s: %w", spec.Slug, err)
		}
		out[spec.Slug] = profile.ID
	}
	return out, nil
}

func (s *Seeder) lookupWhaleAgent(ctx context.Context) (*settingsmodels.Agent, error) {
	agents, err := s.repo.ListAgents(ctx)
	if err != nil {
		return nil, err
	}
	return designonboarding.LookupWhaleAgent(agents)
}

func (s *Seeder) listWorkspaceProfiles(
	ctx context.Context, agentID, workspaceID string,
) ([]*settingsmodels.AgentProfile, error) {
	profiles, err := s.repo.ListAgentProfiles(ctx, agentID)
	if err != nil {
		return nil, err
	}
	var scoped []*settingsmodels.AgentProfile
	for _, profile := range profiles {
		if profile != nil && profile.WorkspaceID == workspaceID {
			scoped = append(scoped, profile)
		}
	}
	return scoped, nil
}

func newDesignAgentProfile(agentID, workspaceID string, spec SeedSpec) *settingsmodels.AgentProfile {
	raw, _ := json.Marshal(spec.SkillSlugs)
	return &settingsmodels.AgentProfile{
		ID:               uuid.NewString(),
		AgentID:          agentID,
		WorkspaceID:      workspaceID,
		Name:             spec.Name,
		AgentDisplayName: "Whale",
		Role:             spec.Role,
		Icon:             spec.Icon,
		AutoApprove:      true,
		AllowIndexing:    true,
		DesiredSkills:    string(raw),
		CustomPrompt:     spec.Description,
		Status:           settingsmodels.AgentStatusIdle,
	}
}
