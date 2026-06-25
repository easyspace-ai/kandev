// Package devserver manages Vite dev server processes for projects.
package devserver

import (
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design/fs"
	"go.uber.org/zap"
)

// Manager manages dev server processes for projects.
type Manager struct {
	mu                   sync.RWMutex
	servers              map[string]*DevServer // keyed by project ID
	basePort             int
	portRangeSize        int
	log                  *logger.Logger
	locks                sync.Map // project ID -> *sync.Mutex
	MintPreviewDataToken func(projectID string) (string, error)
}

func (m *Manager) projectMu(projectID string) *sync.Mutex {
	v, _ := m.locks.LoadOrStore(projectID, &sync.Mutex{})
	return v.(*sync.Mutex)
}

// DevServer represents a running dev server for a project.
type DevServer struct {
	ProjectID string
	Port      int
	URL       string
	Cmd       *exec.Cmd
	Running   bool
	StartedAt time.Time
	exitErr   string
	exitErrMu sync.RWMutex
}

func (ds *DevServer) setExitErr(msg string) {
	ds.exitErrMu.Lock()
	ds.exitErr = msg
	ds.exitErrMu.Unlock()
}

func (ds *DevServer) getExitErr() string {
	ds.exitErrMu.RLock()
	defer ds.exitErrMu.RUnlock()
	return ds.exitErr
}

// NewManager creates a new dev server manager.
func NewManager(basePort, portRangeSize int, log *logger.Logger) *Manager {
	if basePort <= 0 {
		basePort = 5200
	}
	if portRangeSize <= 0 {
		portRangeSize = defaultPortRangeSize
	}
	return &Manager{
		servers:       make(map[string]*DevServer),
		basePort:      basePort,
		portRangeSize: portRangeSize,
		log:           log,
	}
}

// allocatePort finds a free port in the configured range.
// Caller must hold m.mu. skip marks ports rejected after a bind race or conflict.
func (m *Manager) allocatePort(projectID string, skip map[int]bool) (int, error) {
	reserved := make(map[int]string)
	for id, ds := range m.servers {
		if ds.Port > 0 {
			reserved[ds.Port] = id
		}
	}

	var occupied []int
	var reservedPorts []int

	for port := m.basePort; port < m.portRangeEnd(); port++ {
		if owner, ok := reserved[port]; ok && owner != projectID {
			reservedPorts = append(reservedPorts, port)
			continue
		}
		if skip[port] {
			continue
		}
		if portHasListeners(port) {
			if tryReclaimPort(projectID, port) {
				return port, nil
			}
			occupied = append(occupied, port)
			continue
		}
		if portBindable(port) {
			return port, nil
		}
		occupied = append(occupied, port)
	}

	return 0, &PortExhaustedError{
		BasePort:      m.basePort,
		RangeEnd:      m.portRangeEnd(),
		OccupiedPorts: occupied,
		ReservedPorts: reservedPorts,
	}
}

func isPortConflict(errOut string) bool {
	lower := strings.ToLower(errOut)
	return strings.Contains(lower, "already in use") ||
		strings.Contains(lower, "eaddrinuse") ||
		strings.Contains(lower, "strict port")
}

// Restart stops any running or stale dev server for the project and starts a fresh one.
// Stop+Start run under a single per-project lock to avoid restart races.
func (m *Manager) Restart(projectID, projectPath string) (*DevServer, error) {
	mu := m.projectMu(projectID)
	mu.Lock()
	defer mu.Unlock()
	m.stopLocked(projectID)
	return m.startLocked(projectID, projectPath)
}

// Start starts a dev server for the given project.
func (m *Manager) Start(projectID, projectPath string) (*DevServer, error) {
	mu := m.projectMu(projectID)
	mu.Lock()
	defer mu.Unlock()
	return m.startLocked(projectID, projectPath)
}

func (m *Manager) startLocked(projectID, projectPath string) (*DevServer, error) {
	m.mu.Lock()
	if ds, ok := m.servers[projectID]; ok && ds.Running {
		m.mu.Unlock()
		return ds, nil
	}
	if ds, ok := m.servers[projectID]; ok && !ds.Running {
		delete(m.servers, projectID)
	}
	m.mu.Unlock()

	viteBin, err := m.prepareDevServerStart(projectID, projectPath)
	if err != nil {
		return nil, err
	}

	skipped := make(map[int]bool)
	var lastErr error

	for attempt := 0; attempt < 20; attempt++ {
		port, err := m.reservePort(projectID, skipped)
		if err != nil {
			return nil, err
		}

		env := m.appendPreviewDataToken(projectID, buildViteEnv(projectID, os.Environ()))
		startAttempt, err := startViteAttempt(projectID, projectPath, viteBin, port, env)
		if err != nil {
			m.clearPortReservation(projectID)
			return nil, err
		}

		retry, err := m.handleImmediateViteExit(projectID, startAttempt, skipped)
		if err != nil {
			if retry {
				lastErr = err
				continue
			}
			return nil, err
		}

		ds := m.registerRunningDevServer(projectID, startAttempt)
		m.monitorDevServerExit(ds, projectID, startAttempt.exitCh, startAttempt.stderr)
		go m.waitForReady(ds)
		return ds, nil
	}

	if lastErr != nil {
		return nil, fmt.Errorf("failed to start dev server after port retries: %w", lastErr)
	}
	return nil, fmt.Errorf("failed to start dev server: %w", &PortExhaustedError{
		BasePort: m.basePort,
		RangeEnd: m.portRangeEnd(),
	})
}

// Stop stops the dev server for the given project and cleans up stale vite processes.
func (m *Manager) Stop(projectID string) {
	mu := m.projectMu(projectID)
	mu.Lock()
	defer mu.Unlock()
	m.stopLocked(projectID)
}

func (m *Manager) stopLocked(projectID string) {
	killStaleProjectVite(projectID)

	m.mu.Lock()
	ds, ok := m.servers[projectID]
	if ok {
		delete(m.servers, projectID)
	}
	m.mu.Unlock()

	port := 0
	if ok {
		port = ds.Port
		ds.Running = false
		killDevServerProcess(ds)
	}

	if port > 0 {
		killPortListeners(port)
		waitForPortFree(port, 2*time.Second)
	}

	if ok {
		m.log.Info("dev server stopped", zap.String("project_id", projectID))
	}
}

func killDevServerProcess(ds *DevServer) {
	if ds == nil || ds.Cmd == nil || ds.Cmd.Process == nil {
		return
	}
	_ = syscall.Kill(-ds.Cmd.Process.Pid, syscall.SIGKILL)
	done := make(chan struct{})
	go func() {
		_ = ds.Cmd.Wait()
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
	}
}

// killStaleProjectVite terminates orphan vite processes for a project (e.g. after backend restart).
func killStaleProjectVite(projectID string) {
	if projectID == "" {
		return
	}
	switch runtime.GOOS {
	case goOSDarwin, goOSLinux:
		pattern := staleViteMatchPattern(projectID)
		out, err := exec.Command("pgrep", "-f", pattern).Output()
		if err != nil {
			return
		}
		for _, line := range strings.Split(strings.TrimSpace(string(out)), "\n") {
			line = strings.TrimSpace(line)
			if line == "" {
				continue
			}
			pid, err := strconv.Atoi(line)
			if err != nil || pid <= 0 {
				continue
			}
			// Vite is started with Setpgid; kill the whole group first.
			_ = syscall.Kill(-pid, syscall.SIGKILL)
			_ = syscall.Kill(pid, syscall.SIGKILL)
		}
	}
}

// staleViteMatchPattern matches the vite --base preview path without a leading "--"
// so pgrep/pkill on macOS do not treat the pattern as CLI flags.
func staleViteMatchPattern(projectID string) string {
	return "projects/" + projectID + "/preview"
}

func killPortListeners(port int) {
	if port <= 0 {
		return
	}
	switch runtime.GOOS {
	case goOSDarwin, goOSLinux:
		out, err := exec.Command("lsof", "-ti", fmt.Sprintf(":%d", port)).Output()
		if err != nil {
			return
		}
		for _, line := range strings.Split(strings.TrimSpace(string(out)), "\n") {
			if line == "" {
				continue
			}
			pid, err := strconv.Atoi(line)
			if err != nil || pid <= 0 {
				continue
			}
			_ = syscall.Kill(pid, syscall.SIGKILL)
		}
	}
}

func waitForPortFree(port int, timeout time.Duration) {
	deadline := time.Now().Add(timeout)
	addr := fmt.Sprintf(":%d", port)
	for time.Now().Before(deadline) {
		ln, err := net.Listen("tcp", addr)
		if err == nil {
			_ = ln.Close()
			return
		}
		time.Sleep(100 * time.Millisecond)
	}
}

// DevServerStatus summarizes runtime state for API responses.
type DevServerStatus struct {
	Running  bool   `json:"running"`
	Healthy  bool   `json:"healthy"`
	Port     int    `json:"port"`
	ExitErr  string `json:"exitError,omitempty"`
	Starting bool   `json:"starting,omitempty"`
}

// Status returns current dev server state for a project.
func (m *Manager) Status(projectID string) DevServerStatus {
	m.mu.RLock()
	ds, ok := m.servers[projectID]
	m.mu.RUnlock()
	if !ok || ds == nil {
		return DevServerStatus{}
	}
	st := DevServerStatus{
		Running: ds.Running,
		Port:    ds.Port,
		ExitErr: ds.getExitErr(),
	}
	if ds.Running {
		st.Healthy = m.IsHealthy(ds)
		if !st.Healthy && time.Since(ds.StartedAt) < 45*time.Second {
			st.Starting = true
		}
	}
	return st
}

// Get returns the dev server for a project, or nil if not running.
func (m *Manager) Get(projectID string) *DevServer {
	m.mu.RLock()
	defer m.mu.RUnlock()
	ds, ok := m.servers[projectID]
	if !ok || !ds.Running {
		return nil
	}
	return ds
}

// StopAll stops all dev servers in parallel.
func (m *Manager) StopAll() {
	m.mu.RLock()
	projectIDs := make([]string, 0, len(m.servers))
	for id := range m.servers {
		projectIDs = append(projectIDs, id)
	}
	m.mu.RUnlock()

	var wg sync.WaitGroup
	for _, id := range projectIDs {
		wg.Add(1)
		go func(projectID string) {
			defer wg.Done()
			m.Stop(projectID)
		}(id)
	}
	wg.Wait()
}

func (m *Manager) healthURL(ds *DevServer) string {
	return strings.TrimSuffix(ds.URL, "/") + fs.PreviewBasePath(ds.ProjectID)
}

// IsHealthy reports whether the dev server responds successfully at its preview base path.
func (m *Manager) IsHealthy(ds *DevServer) bool {
	if ds == nil || !ds.Running {
		return false
	}
	client := &http.Client{Timeout: 2 * time.Second}
	resp, err := client.Get(m.healthURL(ds))
	if err != nil {
		return false
	}
	defer func() { _ = resp.Body.Close() }()
	// Vite returns 404 for requests outside its configured base — do not treat as healthy.
	return resp.StatusCode >= 200 && resp.StatusCode < 300
}

// WaitForReady polls until the dev server responds or the timeout elapses.
func (m *Manager) WaitForReady(ds *DevServer, timeout time.Duration) error {
	if ds == nil {
		return fmt.Errorf("dev server is nil")
	}
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		if !ds.Running {
			if msg := ds.getExitErr(); msg != "" {
				return fmt.Errorf("dev server stopped before becoming ready: %s", msg)
			}
			return fmt.Errorf("dev server stopped before becoming ready")
		}
		if m.IsHealthy(ds) {
			m.log.Info("dev server ready",
				zap.String("project_id", ds.ProjectID),
				zap.Int("port", ds.Port),
			)
			return nil
		}
		time.Sleep(500 * time.Millisecond)
	}
	m.log.Warn("dev server did not become ready in time",
		zap.String("project_id", ds.ProjectID),
	)
	return fmt.Errorf("dev server not ready after %s", timeout)
}

func (m *Manager) waitForReady(ds *DevServer) {
	_ = m.WaitForReady(ds, 30*time.Second)
}

func localViteBin(projectPath string) (string, error) {
	name := "vite"
	if runtime.GOOS == "windows" {
		name = "vite.cmd"
	}
	bin := filepath.Join(projectPath, "node_modules", ".bin", name)
	if _, err := os.Stat(bin); err != nil {
		if os.IsNotExist(err) {
			return "", fmt.Errorf("vite not installed (missing node_modules) — wait for project setup to finish")
		}
		return "", fmt.Errorf("vite binary unavailable: %w", err)
	}
	return bin, nil
}
