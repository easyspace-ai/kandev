package onboarding

import (
	"context"
	"fmt"
	"strings"

	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design/skills"
	"github.com/kandev/kandev/internal/task/models"
	"go.uber.org/zap"
)

// WorkspaceCreator creates kanban-compatible workspace rows.
type WorkspaceCreator interface {
	CreateWorkspace(ctx context.Context, name, description string) error
	FindWorkspaceIDByName(ctx context.Context, name string) (string, error)
	ListWorkspaceNames(ctx context.Context) ([]string, error)
}

// WorkflowEnsurer materialises design-default workflow and stamps design_workflow_id.
type WorkflowEnsurer interface {
	EnsureDesignWorkflow(ctx context.Context, workspaceID string) (string, error)
}

// DesignWorkspaceLister finds workspaces stamped with design_workflow_id.
type DesignWorkspaceLister interface {
	FindFirstDesignWorkspace(ctx context.Context) (string, error)
	DesignWorkspaceReady(ctx context.Context, workspaceID string) (bool, error)
}

// WorkspaceConfigurator sets default agent profile and executor on a workspace.
type WorkspaceConfigurator interface {
	ConfigureDesignWorkspace(ctx context.Context, workspaceID, agentProfileID, executorID string) error
}

// OnboardingState describes whether design onboarding is complete.
type OnboardingState struct {
	Complete    bool   `json:"complete"`
	WorkspaceID string `json:"workspace_id,omitempty"`
}

// CompleteRequest holds setup wizard input.
type CompleteRequest struct {
	WorkspaceName      string `json:"workspace_name"`
	AgentProfileID     string `json:"agent_profile_id"`
	ExecutorPreference string `json:"executor_preference"`
}

// Service handles design workspace setup.
type Service struct {
	workspaceCreator WorkspaceCreator
	workflowEnsurer  WorkflowEnsurer
	workspaceLister  DesignWorkspaceLister
	workspaceConfig  WorkspaceConfigurator
	profileEnsurer   AgentProfileEnsurer
	agentSeeder      DesignAgentSeeder
	homeDir          string
	log              *logger.Logger
}

// SetAgentSeeder wires optional design agent roster seeding after onboarding.
func (s *Service) SetAgentSeeder(seeder DesignAgentSeeder) {
	s.agentSeeder = seeder
}

// NewService constructs the design onboarding service.
func NewService(
	workspaceCreator WorkspaceCreator,
	workflowEnsurer WorkflowEnsurer,
	workspaceLister DesignWorkspaceLister,
	workspaceConfig WorkspaceConfigurator,
	profileEnsurer AgentProfileEnsurer,
	homeDir string,
	log *logger.Logger,
) *Service {
	return &Service{
		workspaceCreator: workspaceCreator,
		workflowEnsurer:  workflowEnsurer,
		workspaceLister:  workspaceLister,
		workspaceConfig:  workspaceConfig,
		profileEnsurer:   profileEnsurer,
		homeDir:          homeDir,
		log:              log,
	}
}

// GetState returns onboarding completion based on existing design workspaces.
func (s *Service) GetState(ctx context.Context) (*OnboardingState, error) {
	if s.workspaceLister == nil {
		return &OnboardingState{Complete: false}, nil
	}
	wsID, err := s.workspaceLister.FindFirstDesignWorkspace(ctx)
	if err != nil {
		return nil, err
	}
	if wsID == "" {
		return &OnboardingState{Complete: false}, nil
	}
	ready, err := s.workspaceLister.DesignWorkspaceReady(ctx, wsID)
	if err != nil {
		return nil, err
	}
	if !ready {
		return &OnboardingState{Complete: false}, nil
	}
	return &OnboardingState{Complete: true, WorkspaceID: wsID}, nil
}

// Complete creates a design workspace with the design-default workflow.
func (s *Service) Complete(ctx context.Context, req CompleteRequest) (*OnboardingState, error) {
	name := strings.TrimSpace(req.WorkspaceName)
	if name == "" {
		name = "Design Workspace"
	}
	wsID, err := s.resolveWorkspaceID(ctx, name)
	if err != nil {
		return nil, err
	}
	if err := s.finalizeWorkspaceSetup(ctx, wsID, req); err != nil {
		return nil, err
	}
	return &OnboardingState{Complete: true, WorkspaceID: wsID}, nil
}

func (s *Service) resolveWorkspaceID(ctx context.Context, name string) (string, error) {
	wsID, err := s.workspaceCreator.FindWorkspaceIDByName(ctx, name)
	if err != nil {
		return "", err
	}
	if wsID != "" {
		return wsID, nil
	}
	if err := s.workspaceCreator.CreateWorkspace(ctx, name, "Design workspace for website and PPT projects"); err != nil {
		return "", fmt.Errorf("create workspace: %w", err)
	}
	wsID, err = s.workspaceCreator.FindWorkspaceIDByName(ctx, name)
	if err != nil || wsID == "" {
		return "", fmt.Errorf("resolve workspace after create")
	}
	return wsID, nil
}

func (s *Service) finalizeWorkspaceSetup(ctx context.Context, wsID string, req CompleteRequest) error {
	if s.workflowEnsurer != nil {
		if _, err := s.workflowEnsurer.EnsureDesignWorkflow(ctx, wsID); err != nil {
			s.log.Warn("ensure design workflow failed", zap.Error(err))
			return err
		}
	}
	profileID := strings.TrimSpace(req.AgentProfileID)
	if s.profileEnsurer != nil {
		builderID, err := s.profileEnsurer.EnsureDesignBuilderProfile(ctx)
		if err != nil {
			s.log.Warn("ensure design builder profile failed", zap.Error(err))
		} else {
			profileID = ResolveAgentProfileID(profileID, builderID)
		}
	}
	if s.workspaceConfig != nil && profileID != "" {
		execID := mapExecutorPreference(req.ExecutorPreference)
		if err := s.workspaceConfig.ConfigureDesignWorkspace(ctx, wsID, profileID, execID); err != nil {
			s.log.Warn("configure design workspace defaults failed", zap.Error(err))
			return err
		}
	}
	if s.homeDir != "" {
		if err := skills.MaterializeHome(s.homeDir); err != nil {
			s.log.Warn("materialize design skills failed", zap.Error(err))
		}
	}
	if s.agentSeeder != nil {
		if _, err := s.agentSeeder.EnsureBuiltInAgents(ctx, wsID); err != nil {
			s.log.Warn("seed design agents failed", zap.Error(err))
		}
	}
	return nil
}

func mapExecutorPreference(pref string) string {
	switch strings.TrimSpace(pref) {
	case "local_docker":
		return models.ExecutorIDLocalDocker
	case "sprites":
		return models.ExecutorIDSprites
	default:
		return models.ExecutorIDLocal
	}
}
