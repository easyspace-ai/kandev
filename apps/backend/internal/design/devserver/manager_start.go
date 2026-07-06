package devserver

import (
	"bytes"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design/fs"
	"github.com/kandev/kandev/internal/design/projectdata"
	"go.uber.org/zap"
)

type viteStartAttempt struct {
	port   int
	cmd    *exec.Cmd
	stderr *bytes.Buffer
	exitCh chan error
}

func (m *Manager) prepareDevServerStart(projectID, projectPath string) (string, error) {
	m.preparePortRange(projectID)

	if err := projectdata.EnsureProjectData(projectPath); err != nil {
		m.log.Warn("ensure project data before dev server", zap.String("project_id", projectID), zap.Error(err))
	}

	viteBin, err := localViteBin(projectPath)
	if err != nil {
		return "", err
	}

	if _, err := EnsureDataAPIViteConfig(projectPath); err != nil {
		m.log.Warn("ensure vite data config failed", zap.String("project_path", projectPath), zap.Error(err))
	}

	if pkgDir := findPackagesDir(); pkgDir != "" {
		if linkErr := LinkDataPackage(projectPath, pkgDir); linkErr != nil {
			m.log.Warn("failed to link @luckable workspace packages", zap.Error(linkErr))
		}
	}

	return viteBin, nil
}

func (m *Manager) reservePort(projectID string, skipped map[int]bool) (int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	port, err := m.allocatePort(projectID, skipped)
	if err != nil {
		return 0, fmt.Errorf("dev server port allocation failed: %w", err)
	}
	m.servers[projectID] = &DevServer{ProjectID: projectID, Port: port, Running: false}
	return port, nil
}

func (m *Manager) clearPortReservation(projectID string) {
	m.mu.Lock()
	delete(m.servers, projectID)
	m.mu.Unlock()
}

func buildViteCommand(projectID, projectPath, viteBin string, port int, env []string) *exec.Cmd {
	basePath := fs.PreviewBasePath(projectID)
	viteArgs := []string{
		"--port", fmt.Sprintf("%d", port),
		"--host", "0.0.0.0",
		"--strictPort",
		"--base", basePath,
	}
	platformConfig := filepath.Join(projectPath, "vite.config.platform.mjs")
	if _, err := os.Stat(platformConfig); err == nil {
		viteArgs = append(viteArgs, "--config", "vite.config.platform.mjs")
	}
	cmd := exec.Command(viteBin, viteArgs...)
	cmd.Dir = projectPath
	cmd.Env = env
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	return cmd
}

func buildViteEnv(projectID string, baseEnv []string) []string {
	env := append([]string{}, baseEnv...)
	env = append(env,
		"NODE_ENV=development",
		"LUCKABLE_BASE_PATH="+fs.PreviewBasePath(projectID),
		"LUCKABLE_PROJECT_ID="+projectID,
	)
	if port := os.Getenv("LUCKABLE_SERVER_PORT"); port != "" {
		env = append(env, "LUCKABLE_SERVER_PORT="+port)
	} else if port := os.Getenv("KANDEV_SERVER_PORT"); port != "" {
		env = append(env, "LUCKABLE_SERVER_PORT="+port)
	}
	if backendURL := os.Getenv("LUCKABLE_BACKEND_URL"); backendURL != "" {
		env = append(env, "LUCKABLE_BACKEND_URL="+backendURL)
	}
	return env
}

func (m *Manager) appendPreviewDataToken(projectID string, env []string) []string {
	if m.MintPreviewDataToken == nil {
		return env
	}
	token, err := m.MintPreviewDataToken(projectID)
	if err != nil {
		m.log.Warn("failed to mint preview data token for dev server",
			zap.String("project_id", projectID),
			zap.Error(err),
		)
		return env
	}
	if token == "" {
		return env
	}
	return append(env, "LUCKABLE_DATA_TOKEN="+token)
}

func startViteAttempt(projectID, projectPath, viteBin string, port int, env []string) (*viteStartAttempt, error) {
	cmd := buildViteCommand(projectID, projectPath, viteBin, port, env)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Start(); err != nil {
		return nil, fmt.Errorf("failed to start dev server: %w", err)
	}
	exitCh := make(chan error, 1)
	go func() {
		exitCh <- cmd.Wait()
	}()
	return &viteStartAttempt{port: port, cmd: cmd, stderr: &stderr, exitCh: exitCh}, nil
}

func (m *Manager) handleImmediateViteExit(projectID string, attempt *viteStartAttempt, skipped map[int]bool) (retry bool, err error) {
	select {
	case err := <-attempt.exitCh:
		errOut := strings.TrimSpace(attempt.stderr.String())
		m.clearPortReservation(projectID)
		if isPortConflict(errOut) {
			skipped[attempt.port] = true
			killStaleProjectVite(projectID)
			killPortListeners(attempt.port)
			waitForPortFree(attempt.port, 2*time.Second)
			m.log.Warn("dev server port conflict, trying next port",
				zap.String("project_id", projectID),
				zap.Int("port", attempt.port),
			)
			return true, fmt.Errorf("port %d in use: %s", attempt.port, errOut)
		}
		if errOut != "" {
			return false, fmt.Errorf("dev server exited: %v: %s", err, errOut)
		}
		return false, fmt.Errorf("dev server exited: %w", err)
	case <-time.After(500 * time.Millisecond):
		return false, nil
	}
}

func (m *Manager) registerRunningDevServer(projectID string, attempt *viteStartAttempt) *DevServer {
	ds := &DevServer{
		ProjectID: projectID,
		Port:      attempt.port,
		URL:       fmt.Sprintf("http://localhost:%d", attempt.port),
		Cmd:       attempt.cmd,
		Running:   true,
		StartedAt: time.Now(),
	}
	m.mu.Lock()
	m.servers[projectID] = ds
	m.mu.Unlock()
	m.log.Info("dev server started",
		zap.String("project_id", projectID),
		zap.Int("port", attempt.port),
	)
	return ds
}

func (m *Manager) monitorDevServerExit(ds *DevServer, projectID string, exitCh chan error, stderr *bytes.Buffer) {
	go func() {
		err := <-exitCh
		errOut := strings.TrimSpace(stderr.String())
		msg := devServerExitMessage(err, errOut)
		if msg != "" {
			ds.setExitErr(msg)
			logDevServerExit(m.log, projectID, err, errOut)
		}
		m.mu.Lock()
		if existing, ok := m.servers[projectID]; ok && existing == ds {
			ds.Running = false
		}
		m.mu.Unlock()
	}()
}

func devServerExitMessage(err error, errOut string) string {
	if errOut != "" {
		return errOut
	}
	if err != nil {
		return err.Error()
	}
	return ""
}

func logDevServerExit(log *logger.Logger, projectID string, err error, errOut string) {
	if err == nil {
		return
	}
	if errOut != "" {
		log.Warn("dev server exited",
			zap.String("project_id", projectID),
			zap.Error(err),
			zap.String("stderr", errOut),
		)
		return
	}
	log.Debug("dev server exited",
		zap.String("project_id", projectID),
		zap.Error(err),
	)
}
