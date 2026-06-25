package onboarding_test

import (
	"context"
	"testing"

	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design/onboarding"
	"github.com/kandev/kandev/internal/task/models"
)

func testLogger(t *testing.T) *logger.Logger {
	t.Helper()
	log, err := logger.NewLogger(logger.LoggingConfig{Level: "error", Format: "console"})
	if err != nil {
		t.Fatalf("logger: %v", err)
	}
	return log
}

type stubWorkspaceCreator struct {
	names map[string]string
}

func (s *stubWorkspaceCreator) CreateWorkspace(_ context.Context, name, _ string) error {
	if s.names == nil {
		s.names = make(map[string]string)
	}
	id := "ws-" + name
	s.names[name] = id
	return nil
}

func (s *stubWorkspaceCreator) FindWorkspaceIDByName(_ context.Context, name string) (string, error) {
	if s.names == nil {
		return "", nil
	}
	return s.names[name], nil
}

func (s *stubWorkspaceCreator) ListWorkspaceNames(_ context.Context) ([]string, error) {
	return nil, nil
}

type stubWorkflowEnsurer struct {
	called bool
}

func (s *stubWorkflowEnsurer) EnsureDesignWorkflow(_ context.Context, _ string) (string, error) {
	s.called = true
	return "flow-1", nil
}

type stubWorkspaceLister struct {
	id    string
	ready bool
}

func (s *stubWorkspaceLister) FindFirstDesignWorkspace(_ context.Context) (string, error) {
	return s.id, nil
}

func (s *stubWorkspaceLister) DesignWorkspaceReady(_ context.Context, _ string) (bool, error) {
	return s.ready, nil
}

type stubWorkspaceConfigurator struct {
	profileID  string
	executorID string
}

func (s *stubWorkspaceConfigurator) ConfigureDesignWorkspace(
	_ context.Context, _, agentProfileID, executorID string,
) error {
	s.profileID = agentProfileID
	s.executorID = executorID
	return nil
}

func TestService_GetState(t *testing.T) {
	svc := onboarding.NewService(nil, nil, &stubWorkspaceLister{id: "ws-1", ready: true}, nil, nil, "", testLogger(t))
	state, err := svc.GetState(context.Background())
	if err != nil {
		t.Fatalf("GetState: %v", err)
	}
	if !state.Complete || state.WorkspaceID != "ws-1" {
		t.Fatalf("state = %+v", state)
	}
}

func TestService_GetState_IncompleteWithoutAgentProfile(t *testing.T) {
	svc := onboarding.NewService(nil, nil, &stubWorkspaceLister{id: "ws-1", ready: false}, nil, nil, "", testLogger(t))
	state, err := svc.GetState(context.Background())
	if err != nil {
		t.Fatalf("GetState: %v", err)
	}
	if state.Complete {
		t.Fatalf("expected incomplete onboarding when workspace lacks agent profile, got %+v", state)
	}
}

func TestService_Complete(t *testing.T) {
	creator := &stubWorkspaceCreator{}
	ensurer := &stubWorkflowEnsurer{}
	configurator := &stubWorkspaceConfigurator{}
	home := t.TempDir()

	svc := onboarding.NewService(creator, ensurer, nil, configurator, nil, home, testLogger(t))
	state, err := svc.Complete(context.Background(), onboarding.CompleteRequest{
		WorkspaceName:      "Design Workspace",
		AgentProfileID:     "profile-1",
		ExecutorPreference: "local_docker",
	})
	if err != nil {
		t.Fatalf("Complete: %v", err)
	}
	if !state.Complete || state.WorkspaceID == "" {
		t.Fatalf("state = %+v", state)
	}
	if !ensurer.called {
		t.Fatal("expected EnsureDesignWorkflow to run")
	}
	if configurator.profileID != "profile-1" {
		t.Fatalf("profileID = %q", configurator.profileID)
	}
	if configurator.executorID != models.ExecutorIDLocalDocker {
		t.Fatalf("executorID = %q", configurator.executorID)
	}
}
