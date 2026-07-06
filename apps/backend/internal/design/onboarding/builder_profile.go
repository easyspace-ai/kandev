package onboarding

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/kandev/kandev/internal/agent/agents"
	settingsmodels "github.com/kandev/kandev/internal/agent/settings/models"
)

const (
	// DesignBuilderProfileName is the built-in Kanban agent profile for design tasks.
	DesignBuilderProfileName = "Design Builder"
)

// AgentProfileEnsurer creates or returns the Design Builder preset profile.
type AgentProfileEnsurer interface {
	EnsureDesignBuilderProfile(ctx context.Context) (profileID string, err error)
}

// DesignAgentSeeder upserts built-in design agent roster for a workspace.
type DesignAgentSeeder interface {
	EnsureBuiltInAgents(ctx context.Context, workspaceID string) (map[string]string, error)
}

// DesignBuilderSkillSlugs lists bundled design skills materialized into projects.
var DesignBuilderSkillSlugs = []string{
	"website-layout",
	"component-spec",
	"ecommerce-dashboard",
	"design-workflow",
}

func encodeSkillSlugs(slugs []string) string {
	raw, _ := json.Marshal(slugs)
	return string(raw)
}

// ResolveAgentProfileID picks Design Builder when the wizard leaves profile empty.
func ResolveAgentProfileID(requested, builderID string) string {
	if strings.TrimSpace(requested) != "" {
		return strings.TrimSpace(requested)
	}
	return strings.TrimSpace(builderID)
}

// FindDesignBuilderProfile scans agent profiles for the preset name.
func FindDesignBuilderProfile(
	agents []*settingsmodels.Agent,
	listProfiles func(agentID string) ([]*settingsmodels.AgentProfile, error),
) (string, error) {
	for _, agent := range agents {
		if agent == nil {
			continue
		}
		profiles, err := listProfiles(agent.ID)
		if err != nil {
			return "", err
		}
		for _, profile := range profiles {
			if profile != nil && profile.Name == DesignBuilderProfileName {
				return profile.ID, nil
			}
		}
	}
	return "", nil
}

// NewDesignBuilderProfile builds a Whale-backed profile row for onboarding.
func NewDesignBuilderProfile(agentID string) *settingsmodels.AgentProfile {
	return &settingsmodels.AgentProfile{
		AgentID:          agentID,
		Name:             DesignBuilderProfileName,
		AgentDisplayName: "Whale",
		AutoApprove:      true,
		AllowIndexing:    true,
		DesiredSkills:    encodeSkillSlugs(DesignBuilderSkillSlugs),
	}
}

// ErrWhaleAgentNotConfigured indicates Whale is not installed in agent settings.
var ErrWhaleAgentNotConfigured = errors.New("whale ACP agent is not configured; bundled whale-acp is required")

// LookupWhaleAgent returns the Whale agent row from settings, if present.
func LookupWhaleAgent(agentRows []*settingsmodels.Agent) (*settingsmodels.Agent, error) {
	for _, agent := range agentRows {
		if agent == nil {
			continue
		}
		if agent.Name == agents.WhaleACPAgentID {
			return agent, nil
		}
	}
	return nil, fmt.Errorf("%w", ErrWhaleAgentNotConfigured)
}

// ErrPiAgentNotConfigured is retained for backward compatibility.
var ErrPiAgentNotConfigured = ErrWhaleAgentNotConfigured

// LookupPiAgent delegates to LookupWhaleAgent for legacy call sites.
func LookupPiAgent(agentRows []*settingsmodels.Agent) (*settingsmodels.Agent, error) {
	return LookupWhaleAgent(agentRows)
}
