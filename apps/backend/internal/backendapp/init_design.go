package backendapp

import (
	"context"
	"path/filepath"

	"github.com/kandev/kandev/internal/common/config"
	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design"
	designonboarding "github.com/kandev/kandev/internal/design/onboarding"
	designscaffold "github.com/kandev/kandev/internal/design/scaffold"
	designservice "github.com/kandev/kandev/internal/design/service"
)

// initDesignServices constructs the design service and onboarding helpers.
// Returns false if a fatal error prevents startup.
func initDesignServices(
	ctx context.Context,
	cfg *config.Config,
	log *logger.Logger,
	repos *Repositories,
	services *Services,
) bool {
	if !cfg.Features.Design {
		log.Info("Design feature disabled (features.design=false); skipping initialization")
		return true
	}
	_ = ctx

	projectBase := filepath.Join(cfg.ResolvedDataDir(), "design-projects")
	templateDir := designscaffold.ResolveTemplateDir(cfg.ResolvedHomeDir())
	workflowEnsurer := &workflowEnsurerAdapter{repo: repos.Task}

	core := designservice.NewService(designservice.Options{
		Repo:        repos.Design,
		ProjectBase: projectBase,
		TemplateDir: templateDir,
		HomeDir:     cfg.ResolvedHomeDir(),
		TaskCreator: &designTaskCreatorAdapter{
			taskSvc: services.Task,
			repo:    repos.Task,
		},
		WorkflowEnsurer: workflowEnsurer,
		Log:             log,
	})

	onboardingSvc := designonboarding.NewService(
		&taskWorkspaceCreatorAdapter{taskSvc: services.Task},
		workflowEnsurer,
		&designWorkspaceListerAdapter{taskSvc: services.Task},
		&designWorkspaceConfiguratorAdapter{taskSvc: services.Task},
		&designAgentProfileEnsurerAdapter{repo: repos.AgentSettings},
		cfg.ResolvedHomeDir(),
		log,
	)

	services.DesignSvcs = &design.Services{
		Core:       core,
		Onboarding: onboardingSvc,
	}
	log.Info("Design service constructed")
	return true
}
