package agents

import (
	"context"
	"database/sql"
	"testing"

	settingsmodels "github.com/kandev/kandev/internal/agent/settings/models"
)

type patchFakeRepo struct {
	profile *settingsmodels.AgentProfile
}

func (f *patchFakeRepo) CreateAgent(context.Context, *settingsmodels.Agent) error { return nil }
func (f *patchFakeRepo) GetAgent(context.Context, string) (*settingsmodels.Agent, error) {
	return nil, sql.ErrNoRows
}
func (f *patchFakeRepo) GetAgentByName(context.Context, string) (*settingsmodels.Agent, error) {
	return nil, sql.ErrNoRows
}
func (f *patchFakeRepo) UpdateAgent(context.Context, *settingsmodels.Agent) error { return nil }
func (f *patchFakeRepo) DeleteAgent(context.Context, string) error                { return nil }
func (f *patchFakeRepo) ListAgents(context.Context) ([]*settingsmodels.Agent, error) {
	return nil, nil
}
func (f *patchFakeRepo) ListTUIAgents(context.Context) ([]*settingsmodels.Agent, error) {
	return nil, nil
}
func (f *patchFakeRepo) GetAgentProfileMcpConfig(context.Context, string) (*settingsmodels.AgentProfileMcpConfig, error) {
	return nil, nil
}
func (f *patchFakeRepo) UpsertAgentProfileMcpConfig(context.Context, *settingsmodels.AgentProfileMcpConfig) error {
	return nil
}
func (f *patchFakeRepo) CreateAgentProfile(context.Context, *settingsmodels.AgentProfile) error {
	return nil
}
func (f *patchFakeRepo) DeleteAgentProfile(context.Context, string) error { return nil }
func (f *patchFakeRepo) GetAgentProfileIncludingDeleted(context.Context, string) (*settingsmodels.AgentProfile, error) {
	return nil, sql.ErrNoRows
}
func (f *patchFakeRepo) ListAgentProfiles(context.Context, string) ([]*settingsmodels.AgentProfile, error) {
	return nil, nil
}
func (f *patchFakeRepo) HasDeletedAgentProfiles(context.Context, string) (bool, error) {
	return false, nil
}
func (f *patchFakeRepo) Close() error { return nil }

func (f *patchFakeRepo) GetAgentProfile(_ context.Context, _ string) (*settingsmodels.AgentProfile, error) {
	if f.profile == nil {
		return nil, sql.ErrNoRows
	}
	copy := *f.profile
	return &copy, nil
}

func (f *patchFakeRepo) UpdateAgentProfile(_ context.Context, profile *settingsmodels.AgentProfile) error {
	f.profile = profile
	return nil
}

func TestPatchAgent_UpdatesSkillFields(t *testing.T) {
	repo := &patchFakeRepo{
		profile: &settingsmodels.AgentProfile{
			ID:            "profile-1",
			Name:          "Website Builder",
			SkillIDs:      `[]`,
			DesiredSkills: `["design-workflow"]`,
			CustomPrompt:  "Enterprise websites.",
		},
	}
	svc := &Service{repo: repo}

	skillIDs := `["sk-1","sk-2"]`
	desired := `["website-layout","design-workflow"]`
	customPrompt := "Updated description"
	name := "Site Builder"

	got, err := svc.PatchAgent(context.Background(), "profile-1", patchAgentRequest{
		Name:          &name,
		SkillIDs:      &skillIDs,
		DesiredSkills: &desired,
		CustomPrompt:  &customPrompt,
	})
	if err != nil {
		t.Fatalf("PatchAgent: %v", err)
	}
	if got.Name != name {
		t.Fatalf("name = %q, want %q", got.Name, name)
	}
	if got.SkillIDs != skillIDs {
		t.Fatalf("skill_ids = %q, want %q", got.SkillIDs, skillIDs)
	}
	if got.DesiredSkills != desired {
		t.Fatalf("desired_skills = %q, want %q", got.DesiredSkills, desired)
	}
	if got.CustomPrompt != customPrompt {
		t.Fatalf("custom_prompt = %q, want %q", got.CustomPrompt, customPrompt)
	}
}
