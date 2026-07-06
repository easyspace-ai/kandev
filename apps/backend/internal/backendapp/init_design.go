package backendapp

import (
	"context"
	"path/filepath"

	"github.com/kandev/kandev/internal/common/config"
	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design"
	designagents "github.com/kandev/kandev/internal/design/agents"
	designjobs "github.com/kandev/kandev/internal/design/jobs"
	designonboarding "github.com/kandev/kandev/internal/design/onboarding"
	designpreviewdata "github.com/kandev/kandev/internal/design/previewdata"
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
	core.DevManager().MintPreviewDataToken = designpreviewdata.MintToken

	onboardingSvc := designonboarding.NewService(
		&taskWorkspaceCreatorAdapter{taskSvc: services.Task},
		workflowEnsurer,
		&designWorkspaceListerAdapter{taskSvc: services.Task},
		&designWorkspaceConfiguratorAdapter{taskSvc: services.Task},
		&designAgentProfileEnsurerAdapter{repo: repos.AgentSettings},
		cfg.ResolvedHomeDir(),
		log,
	)
	agentSvc := designagents.NewService(repos.AgentSettings, log)
	onboardingSvc.SetAgentSeeder(agentSvc)

	services.DesignSvcs = &design.Services{
		Core:       core,
		Onboarding: onboardingSvc,
		Agents:     agentSvc,
	}
	if repos.Design != nil {
		runner := designjobs.NewBackgroundRunner(0, func(listCtx context.Context) ([]string, error) {
			return repos.Design.ListRunnableProjectPaths(listCtx)
		})
		runner.Start(ctx)
		services.DesignRoutineRunner = runner
	}
	log.Info("Design service constructed")
	return true
}
