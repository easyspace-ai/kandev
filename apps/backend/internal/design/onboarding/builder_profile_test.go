package onboarding_test

import (
	"errors"
	"testing"

	"github.com/kandev/kandev/internal/agent/agents"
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
	agentRows := []*settingsmodels.Agent{{ID: "a1", Name: agents.WhaleACPAgentID}}
	id, err := onboarding.FindDesignBuilderProfile(agentRows, func(agentID string) ([]*settingsmodels.AgentProfile, error) {
		return []*settingsmodels.AgentProfile{{ID: "p1", Name: onboarding.DesignBuilderProfileName}}, nil
	})
	if err != nil || id != "p1" {
		t.Fatalf("id=%q err=%v", id, err)
	}
}

func TestLookupWhaleAgent(t *testing.T) {
	t.Run("finds whale-acp by registry name", func(t *testing.T) {
		want := &settingsmodels.Agent{ID: "uuid-1", Name: agents.WhaleACPAgentID}
		got, err := onboarding.LookupWhaleAgent([]*settingsmodels.Agent{want})
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if got != want {
			t.Fatalf("got %+v want %+v", got, want)
		}
	})

	t.Run("returns ErrWhaleAgentNotConfigured when missing", func(t *testing.T) {
		_, err := onboarding.LookupWhaleAgent([]*settingsmodels.Agent{
			{ID: "a1", Name: "claude-acp"},
		})
		if !errors.Is(err, onboarding.ErrWhaleAgentNotConfigured) {
			t.Fatalf("got %v want ErrWhaleAgentNotConfigured", err)
		}
	})
}
