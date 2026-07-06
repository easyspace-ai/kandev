package agents_test

import (
	"context"
	"database/sql"
	"testing"

	"github.com/kandev/kandev/internal/agent/agents"
	settingsmodels "github.com/kandev/kandev/internal/agent/settings/models"
	settingsstore "github.com/kandev/kandev/internal/agent/settings/store"
	designagents "github.com/kandev/kandev/internal/design/agents"
)

type seedFakeRepo struct {
	agents   map[string]*settingsmodels.Agent
	profiles map[string][]*settingsmodels.AgentProfile
}

func newSeedFakeRepo() *seedFakeRepo {
	return &seedFakeRepo{
		agents:   map[string]*settingsmodels.Agent{},
		profiles: map[string][]*settingsmodels.AgentProfile{},
	}
}

func (f *seedFakeRepo) withWhale() *seedFakeRepo {
	f.agents["whale-1"] = &settingsmodels.Agent{ID: "whale-1", Name: agents.WhaleACPAgentID}
	return f
}

func (f *seedFakeRepo) CreateAgent(context.Context, *settingsmodels.Agent) error { return nil }
func (f *seedFakeRepo) GetAgent(context.Context, string) (*settingsmodels.Agent, error) {
	return nil, sql.ErrNoRows
}
func (f *seedFakeRepo) GetAgentByName(context.Context, string) (*settingsmodels.Agent, error) {
	return nil, sql.ErrNoRows
}
func (f *seedFakeRepo) UpdateAgent(context.Context, *settingsmodels.Agent) error { return nil }
func (f *seedFakeRepo) DeleteAgent(context.Context, string) error                { return nil }

func (f *seedFakeRepo) ListAgents(context.Context) ([]*settingsmodels.Agent, error) {
	out := make([]*settingsmodels.Agent, 0, len(f.agents))
	for _, agent := range f.agents {
		out = append(out, agent)
	}
	return out, nil
}

func (f *seedFakeRepo) ListTUIAgents(context.Context) ([]*settingsmodels.Agent, error) {
	return nil, nil
}

func (f *seedFakeRepo) GetAgentProfileMcpConfig(context.Context, string) (*settingsmodels.AgentProfileMcpConfig, error) {
	return nil, nil
}
func (f *seedFakeRepo) UpsertAgentProfileMcpConfig(context.Context, *settingsmodels.AgentProfileMcpConfig) error {
	return nil
}

func (f *seedFakeRepo) CreateAgentProfile(_ context.Context, profile *settingsmodels.AgentProfile) error {
	f.profiles[profile.AgentID] = append(f.profiles[profile.AgentID], profile)
	return nil
}

func (f *seedFakeRepo) UpdateAgentProfile(context.Context, *settingsmodels.AgentProfile) error {
	return nil
}
func (f *seedFakeRepo) DeleteAgentProfile(context.Context, string) error { return nil }
func (f *seedFakeRepo) GetAgentProfile(context.Context, string) (*settingsmodels.AgentProfile, error) {
	return nil, sql.ErrNoRows
}
func (f *seedFakeRepo) GetAgentProfileIncludingDeleted(context.Context, string) (*settingsmodels.AgentProfile, error) {
	return nil, sql.ErrNoRows
}
func (f *seedFakeRepo) HasDeletedAgentProfiles(context.Context, string) (bool, error) {
	return false, nil
}

func (f *seedFakeRepo) ListAgentProfiles(_ context.Context, agentID string) ([]*settingsmodels.AgentProfile, error) {
	return f.profiles[agentID], nil
}

func (f *seedFakeRepo) Close() error { return nil }

var _ settingsstore.Repository = (*seedFakeRepo)(nil)

func TestDefaultAgentSlugForTemplate(t *testing.T) {
	tests := map[string]string{
		"dashboard":  "design-dashboard",
		"website":    "design-website",
		"fullstack":  "design-modular",
		"vite-react": "design-website",
	}
	for tpl, want := range tests {
		if got := designagents.DefaultAgentSlugForTemplate(tpl); got != want {
			t.Fatalf("%s: got %q want %q", tpl, got, want)
		}
	}
}

func TestBuiltInSeedsCount(t *testing.T) {
	if len(designagents.BuiltInSeeds()) != 4 {
		t.Fatalf("expected 4 built-in design agents")
	}
	roles := map[settingsmodels.AgentRole]bool{}
	for _, spec := range designagents.BuiltInSeeds() {
		if roles[spec.Role] {
			t.Fatalf("duplicate role %q", spec.Role)
		}
		roles[spec.Role] = true
	}
}

func TestEnsureBuiltInAgents_createsMissingProfiles(t *testing.T) {
	repo := newSeedFakeRepo().withWhale()
	seeder := designagents.NewSeeder(repo)

	slugIDs, err := seeder.EnsureBuiltInAgents(context.Background(), "ws-gin")
	if err != nil {
		t.Fatalf("EnsureBuiltInAgents: %v", err)
	}
	if len(slugIDs) != 4 {
		t.Fatalf("got %d slug ids, want 4", len(slugIDs))
	}
	profiles, err := repo.ListAgentProfiles(context.Background(), "whale-1")
	if err != nil {
		t.Fatalf("ListAgentProfiles: %v", err)
	}
	if len(profiles) != 4 {
		t.Fatalf("got %d profiles, want 4", len(profiles))
	}
	for _, profile := range profiles {
		if profile.WorkspaceID != "ws-gin" {
			t.Fatalf("profile %q has workspace %q", profile.Name, profile.WorkspaceID)
		}
	}
}

func TestEnsureBuiltInAgents_idempotent(t *testing.T) {
	repo := newSeedFakeRepo().withWhale()
	seeder := designagents.NewSeeder(repo)

	if _, err := seeder.EnsureBuiltInAgents(context.Background(), "ws-gin"); err != nil {
		t.Fatalf("first seed: %v", err)
	}
	if _, err := seeder.EnsureBuiltInAgents(context.Background(), "ws-gin"); err != nil {
		t.Fatalf("second seed: %v", err)
	}
	profiles, err := repo.ListAgentProfiles(context.Background(), "whale-1")
	if err != nil {
		t.Fatalf("ListAgentProfiles: %v", err)
	}
	if len(profiles) != 4 {
		t.Fatalf("got %d profiles after re-seed, want 4", len(profiles))
	}
}

func TestListWorkspaceAgents_ensureSeeded(t *testing.T) {
	repo := newSeedFakeRepo().withWhale()
	svc := designagents.NewService(repo, nil)

	listed, err := svc.ListWorkspaceAgents(context.Background(), "ws-gin")
	if err != nil {
		t.Fatalf("ListWorkspaceAgents: %v", err)
	}
	if len(listed) != 4 {
		t.Fatalf("got %d agents, want 4", len(listed))
	}
}
