package onboarding

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	settingsmodels "github.com/kandev/kandev/internal/agent/settings/models"
)

const (
	// DesignBuilderProfileName is the built-in Kanban agent profile for design tasks.
	DesignBuilderProfileName = "Design Builder"
	// DesignBuilderAgentName matches agents.Name() for Pi ACP in the agent registry.
	DesignBuilderAgentName = "Pi Coding Agent ACP"
)

// AgentProfileEnsurer creates or returns the Design Builder preset profile.
type AgentProfileEnsurer interface {
	EnsureDesignBuilderProfile(ctx context.Context) (profileID string, err error)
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

// NewDesignBuilderProfile builds a Pi-backed profile row for onboarding.
func NewDesignBuilderProfile(agentID string) *settingsmodels.AgentProfile {
	return &settingsmodels.AgentProfile{
		AgentID:          agentID,
		Name:             DesignBuilderProfileName,
		AgentDisplayName: "Pi",
		AutoApprove:      true,
		AllowIndexing:    true,
		DesiredSkills:    encodeSkillSlugs(DesignBuilderSkillSlugs),
	}
}

// ErrPiAgentNotConfigured indicates Pi is not installed in agent settings.
var ErrPiAgentNotConfigured = errors.New("pi coding agent ACP is not configured; add Pi from Settings → Agents")

// LookupPiAgent returns the Pi agent row from settings, if present.
func LookupPiAgent(agents []*settingsmodels.Agent) (*settingsmodels.Agent, error) {
	for _, agent := range agents {
		if agent == nil {
			continue
		}
		if agent.Name == DesignBuilderAgentName {
			return agent, nil
		}
	}
	return nil, fmt.Errorf("%w", ErrPiAgentNotConfigured)
}
