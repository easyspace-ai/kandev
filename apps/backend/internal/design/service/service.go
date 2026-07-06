package service

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design/devserver"
	designmodels "github.com/kandev/kandev/internal/design/models"
	designsqlite "github.com/kandev/kandev/internal/design/repository/sqlite"
	"github.com/kandev/kandev/internal/design/scaffold"
	"github.com/kandev/kandev/internal/design/skills"
	"github.com/kandev/kandev/internal/design/templates"
	"go.uber.org/zap"
)

// TaskCreator creates a Kandev task bound to a design project.
type TaskCreator interface {
	CreateDesignTask(ctx context.Context, workspaceID, title, description string) (taskID string, err error)
	BindDesignTask(ctx context.Context, taskID, projectPath, projectID string) error
	EnsureTaskLaunchDefaults(ctx context.Context, workspaceID, taskID string) error
}

// WorkflowEnsurer ensures the design-default workflow exists for a workspace.
type WorkflowEnsurer interface {
	EnsureDesignWorkflow(ctx context.Context, workspaceID string) (workflowID string, err error)
}

// Service orchestrates design project lifecycle.
type Service struct {
	repo            *designsqlite.Repository
	scaffold        *scaffold.Manager
	devMgr          *devserver.Manager
	projectBase     string
	templateDir     string
	taskCreator     TaskCreator
	workflowEnsurer WorkflowEnsurer
	homeDir         string
	log             *logger.Logger
}

// Options configures the design service.
type Options struct {
	Repo            *designsqlite.Repository
	ProjectBase     string
	TemplateDir     string
	TaskCreator     TaskCreator
	WorkflowEnsurer WorkflowEnsurer
	HomeDir         string
	Log             *logger.Logger
}

// NewService constructs a design service.
func NewService(opts Options) *Service {
	log := opts.Log
	basePort := 5300
	devMgr := devserver.NewManager(basePort, 200, log)
	scaffoldMgr := scaffold.NewManager(opts.TemplateDir, log)
	return &Service{
		repo:            opts.Repo,
		scaffold:        scaffoldMgr,
		devMgr:          devMgr,
		projectBase:     opts.ProjectBase,
		templateDir:     opts.TemplateDir,
		taskCreator:     opts.TaskCreator,
		workflowEnsurer: opts.WorkflowEnsurer,
		homeDir:         opts.HomeDir,
		log:             log,
	}
}

// DevManager exposes the Vite dev server manager for HTTP handlers.
func (s *Service) DevManager() *devserver.Manager {
	return s.devMgr
}

// ProjectBase returns the on-disk root for design project workspaces.
func (s *Service) ProjectBase() string {
	return s.projectBase
}

// Repo returns the design repository.
func (s *Service) Repo() *designsqlite.Repository {
	return s.repo
}

// ListTemplates returns built-in scaffold templates.
func (s *Service) ListTemplates() []templates.Template {
	return templates.List()
}

// ListProjects lists design projects for a workspace.
func (s *Service) ListProjects(ctx context.Context, workspaceID string) ([]*designmodels.Project, error) {
	return s.repo.ListProjects(ctx, workspaceID)
}

// GetProject fetches a project by id.
func (s *Service) GetProject(ctx context.Context, workspaceID, projectID string) (*designmodels.Project, error) {
	project, err := s.repo.GetProject(ctx, projectID, workspaceID)
	if err != nil {
		return nil, err
	}
	if s.taskCreator != nil && project.TaskID != "" {
		if err := s.taskCreator.EnsureTaskLaunchDefaults(ctx, workspaceID, project.TaskID); err != nil {
			s.log.Warn("ensure design task launch defaults failed",
				zap.String("project_id", projectID),
				zap.String("task_id", project.TaskID),
				zap.Error(err))
		}
	}
	return project, nil
}

// CreateProjectRequest holds project creation input.
type CreateProjectRequest struct {
	WorkspaceID string
	Name        string
	TemplateID  string
	Kind        designmodels.ProjectKind
	Prompt      string
}

// CreateProject scaffolds a project, binds a task, and starts the dev server.
func (s *Service) CreateProject(ctx context.Context, req CreateProjectRequest) (*designmodels.Project, error) {
	if req.WorkspaceID == "" {
		return nil, fmt.Errorf("workspace_id is required")
	}
	name := req.Name
	if name == "" {
		name = "Untitled Design Project"
	}
	templateID := req.TemplateID
	if templateID == "" {
		templateID = templates.DefaultID
	}
	if _, err := templates.Get(templateID); err != nil {
		return nil, err
	}
	kind := req.Kind
	if kind == "" {
		kind = designmodels.ProjectKindWebsite
	}

	if s.workflowEnsurer != nil {
		if _, err := s.workflowEnsurer.EnsureDesignWorkflow(ctx, req.WorkspaceID); err != nil {
			return nil, fmt.Errorf("ensure design workflow: %w", err)
		}
	}

	id := uuid.New().String()
	projectPath := filepath.Join(s.projectBase, req.WorkspaceID, id)
	if err := os.MkdirAll(projectPath, 0o755); err != nil {
		return nil, fmt.Errorf("create project directory: %w", err)
	}

	project := &designmodels.Project{
		ID:          id,
		WorkspaceID: req.WorkspaceID,
		Name:        name,
		Kind:        kind,
		Template:    templateID,
		Status:      "creating",
		ProjectPath: projectPath,
	}
	if err := s.repo.CreateProject(ctx, project); err != nil {
		return nil, err
	}

	if s.taskCreator != nil {
		desc := buildDesignTaskDescription(templateID, req.Prompt)
		taskID, err := s.taskCreator.CreateDesignTask(ctx, req.WorkspaceID, name, desc)
		if err != nil {
			_ = s.repo.DeleteProject(ctx, id, req.WorkspaceID)
			_ = os.RemoveAll(projectPath)
			return nil, fmt.Errorf("create design task: %w", err)
		}
		if err := s.repo.SetProjectTaskID(ctx, id, taskID); err != nil {
			return nil, fmt.Errorf("bind design task: %w", err)
		}
		project.TaskID = taskID
		if err := s.taskCreator.BindDesignTask(ctx, taskID, projectPath, id); err != nil {
			return nil, fmt.Errorf("bind design task workspace: %w", err)
		}
	}

	go s.bootstrapProject(id, projectPath, templateID)

	return project, nil
}

func (s *Service) bootstrapProject(projectID, projectPath, templateID string) {
	bg := context.Background()
	if err := s.scaffold.InitProject(projectPath, templateID); err != nil {
		s.log.Error("design scaffold failed", zap.String("project_id", projectID), zap.Error(err))
		_ = s.repo.UpdateProjectStatus(bg, projectID, "stopped", err.Error(), 0)
		return
	}
	if s.homeDir != "" {
		if err := skills.CopyToProject(projectPath, s.homeDir); err != nil {
			s.log.Warn("copy design skills to project failed",
				zap.String("project_id", projectID), zap.Error(err))
		}
	}
	if err := initDesignProjectGit(projectPath); err != nil {
		s.log.Warn("design git init failed", zap.String("project_id", projectID), zap.Error(err))
	}
	ds, err := s.devMgr.Start(projectID, projectPath)
	if err != nil {
		s.log.Error("design dev server start failed", zap.String("project_id", projectID), zap.Error(err))
		_ = s.repo.UpdateProjectStatus(bg, projectID, "idle", err.Error(), 0)
		return
	}
	if err := s.devMgr.WaitForReady(ds, 60*time.Second); err != nil {
		s.log.Error("design dev server not ready", zap.String("project_id", projectID), zap.Error(err))
		_ = s.repo.UpdateProjectStatus(bg, projectID, "idle", err.Error(), ds.Port)
		return
	}
	_ = s.repo.UpdateProjectStatus(bg, projectID, "running", "", ds.Port)
}

func buildDesignTaskDescription(templateID, userPrompt string) string {
	block := templates.PromptBlock(templateID)
	userPrompt = strings.TrimSpace(userPrompt)
	if userPrompt == "" {
		return block
	}
	if block == "" {
		return userPrompt
	}
	return block + "\n\nUser design brief:\n" + userPrompt
}

// DeleteProject removes a project row and stops its dev server.
func (s *Service) DeleteProject(ctx context.Context, workspaceID, projectID string) error {
	if _, err := s.repo.GetProject(ctx, projectID, workspaceID); err != nil {
		return err
	}
	s.devMgr.Stop(projectID)
	return s.repo.DeleteProject(ctx, projectID, workspaceID)
}

// RestartDevServer restarts the Vite process for a project.
func (s *Service) RestartDevServer(ctx context.Context, workspaceID, projectID string) error {
	project, err := s.repo.GetProject(ctx, projectID, workspaceID)
	if err != nil {
		return err
	}
	s.devMgr.Stop(projectID)
	ds, err := s.devMgr.Start(projectID, project.ProjectPath)
	if err != nil {
		return err
	}
	if err := s.devMgr.WaitForReady(ds, 60*time.Second); err != nil {
		_ = s.repo.UpdateProjectStatus(ctx, projectID, "idle", err.Error(), ds.Port)
		return err
	}
	return s.repo.UpdateProjectStatus(ctx, projectID, "running", "", ds.Port)
}

// StartDevServer starts (or returns) the Vite dev server for a project.
func (s *Service) StartDevServer(ctx context.Context, workspaceID, projectID string) (*devserver.DevServer, error) {
	project, err := s.repo.GetProject(ctx, projectID, workspaceID)
	if err != nil {
		return nil, err
	}
	if ds := s.devMgr.Get(projectID); ds != nil && s.devMgr.IsHealthy(ds) {
		return ds, nil
	}
	s.devMgr.Stop(projectID)
	ds, err := s.devMgr.Start(projectID, project.ProjectPath)
	if err != nil {
		return nil, err
	}
	if err := s.devMgr.WaitForReady(ds, 60*time.Second); err != nil {
		_ = s.repo.UpdateProjectStatus(ctx, projectID, "idle", err.Error(), ds.Port)
		return nil, err
	}
	if err := s.repo.UpdateProjectStatus(ctx, projectID, "running", "", ds.Port); err != nil {
		return ds, err
	}
	return ds, nil
}

// StopDevServer stops the Vite dev server for a project.
func (s *Service) StopDevServer(ctx context.Context, workspaceID, projectID string) error {
	if _, err := s.repo.GetProject(ctx, projectID, workspaceID); err != nil {
		return err
	}
	s.devMgr.Stop(projectID)
	return s.repo.UpdateProjectStatus(ctx, projectID, "idle", "", 0)
}

// DevServerStatus returns live dev server state for a project.
func (s *Service) DevServerStatus(projectID string) devserver.DevServerStatus {
	return s.devMgr.Status(projectID)
}
