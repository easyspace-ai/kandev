package onboarding_test

import (
	"testing"

	settingsmodels "github.com/kandev/kandev/internal/agent/settings/models"
	"github.com/kandev/kandev/internal/design/onboarding"
)

func TestResolveAgentProfileID(t *testing.T) {
	if got := onboarding.ResolveAgentProfileID("", "builder-1"); got != "builder-1" {
		t.Fatalf("got %q", got)
	}
	if got := onboarding.ResolveAgentProfileID("custom", "builder-1"); got != "custom" {
		t.Fatalf("got %q", got)
	}
}

func TestFindDesignBuilderProfile(t *testing.T) {
	agents := []*settingsmodels.Agent{{ID: "a1", Name: "Pi Coding Agent ACP"}}
	id, err := onboarding.FindDesignBuilderProfile(agents, func(agentID string) ([]*settingsmodels.AgentProfile, error) {
		return []*settingsmodels.AgentProfile{{ID: "p1", Name: onboarding.DesignBuilderProfileName}}, nil
	})
	if err != nil || id != "p1" {
		t.Fatalf("id=%q err=%v", id, err)
	}
}
