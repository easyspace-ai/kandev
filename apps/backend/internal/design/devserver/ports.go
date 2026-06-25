package devserver

import (
	"fmt"
	"net"
	"os/exec"
	"runtime"
	"strconv"
	"strings"
	"time"
)

const defaultPortRangeSize = 100

// PortExhaustedError is returned when no port is available in the configured range.
type PortExhaustedError struct {
	BasePort      int
	RangeEnd      int
	OccupiedPorts []int
	ReservedPorts []int
}

func (e *PortExhaustedError) Error() string {
	return fmt.Sprintf(
		"no free dev server port in range %d-%d (%d occupied externally, %d reserved by other projects)",
		e.BasePort, e.RangeEnd-1, len(e.OccupiedPorts), len(e.ReservedPorts),
	)
}

// RecoveryHint returns a user-facing suggestion for dev server start failures.
func RecoveryHint(err error) string {
	if err == nil {
		return ""
	}
	var exhausted *PortExhaustedError
	if AsPortExhausted(err, &exhausted) {
		return fmt.Sprintf(
			"All preview ports %d-%d appear in use. Stop other dev servers or restart Luckable, then retry.",
			exhausted.BasePort, exhausted.RangeEnd-1,
		)
	}
	msg := strings.ToLower(err.Error())
	if strings.Contains(msg, "port") && strings.Contains(msg, "use") {
		return "A preview port conflict occurred. Wait a moment and retry, or restart the dev server from the project menu."
	}
	return "Retry starting the dev server. If the problem persists, restart Luckable."
}

// AsPortExhausted reports whether err wraps a PortExhaustedError.
func AsPortExhausted(err error, target **PortExhaustedError) bool {
	for err != nil {
		if pe, ok := err.(*PortExhaustedError); ok {
			*target = pe
			return true
		}
		err = unwrapOne(err)
	}
	return false
}

func unwrapOne(err error) error {
	type unwrapper interface{ Unwrap() error }
	if u, ok := err.(unwrapper); ok {
		return u.Unwrap()
	}
	return nil
}

// PortRangeStatus summarizes port availability for the configured dev server range.
type PortRangeStatus struct {
	BasePort          int            `json:"basePort"`
	RangeEnd          int            `json:"rangeEnd"`
	AvailableCount    int            `json:"availableCount"`
	OccupiedCount     int            `json:"occupiedCount"`
	ReservedCount     int            `json:"reservedCount"`
	AvailablePorts    []int          `json:"availablePorts,omitempty"`
	OccupiedPorts     []int          `json:"occupiedPorts,omitempty"`
	ReservedByProject map[int]string `json:"reservedByProject,omitempty"`
}

func (m *Manager) portRangeEnd() int {
	return m.basePort + m.portRangeSize
}

// PortRangeStatus scans the configured port range and reports availability.
func (m *Manager) PortRangeStatus() PortRangeStatus {
	m.mu.RLock()
	reserved := make(map[int]string, len(m.servers))
	for id, ds := range m.servers {
		if ds.Port > 0 {
			reserved[ds.Port] = id
		}
	}
	m.mu.RUnlock()

	status := PortRangeStatus{
		BasePort:          m.basePort,
		RangeEnd:          m.portRangeEnd(),
		ReservedByProject: make(map[int]string),
	}

	for port := m.basePort; port < m.portRangeEnd(); port++ {
		if projectID, ok := reserved[port]; ok {
			status.ReservedCount++
			status.ReservedByProject[port] = projectID
			continue
		}
		if portAvailable(port) {
			status.AvailableCount++
			if len(status.AvailablePorts) < 20 {
				status.AvailablePorts = append(status.AvailablePorts, port)
			}
		} else {
			status.OccupiedCount++
			if len(status.OccupiedPorts) < 20 {
				status.OccupiedPorts = append(status.OccupiedPorts, port)
			}
		}
	}
	return status
}

// preparePortRange runs orphan cleanup before port selection for a project.
func (m *Manager) preparePortRange(projectID string) {
	killStaleProjectVite(projectID)
	reclaimProjectPortsInRange(projectID, m.basePort, m.portRangeSize)
}

func reclaimProjectPortsInRange(projectID string, basePort, rangeSize int) {
	pattern := staleViteMatchPattern(projectID)
	for port := basePort; port < basePort+rangeSize; port++ {
		if !portHasListeners(port) {
			continue
		}
		if portListenersMatchPattern(port, pattern) {
			killPortListeners(port)
			waitForPortFree(port, 2*time.Second)
		}
	}
}

func portHasListeners(port int) bool {
	return len(portListenerPIDs(port)) > 0
}

func portListenerPIDs(port int) []int {
	switch runtime.GOOS {
	case goOSDarwin, goOSLinux:
		out, err := exec.Command("lsof", "-ti", fmt.Sprintf(":%d", port)).Output()
		if err != nil {
			return nil
		}
		var pids []int
		for _, line := range strings.Split(strings.TrimSpace(string(out)), "\n") {
			line = strings.TrimSpace(line)
			if line == "" {
				continue
			}
			pid, err := strconv.Atoi(line)
			if err != nil || pid <= 0 {
				continue
			}
			pids = append(pids, pid)
		}
		return pids
	default:
		return nil
	}
}

func portListenersMatchPattern(port int, pattern string) bool {
	pids := portListenerPIDs(port)
	if len(pids) == 0 {
		return false
	}
	switch runtime.GOOS {
	case goOSDarwin, goOSLinux:
		for _, pid := range pids {
			out, err := exec.Command("ps", "-p", strconv.Itoa(pid), "-o", "command=").Output()
			if err != nil {
				continue
			}
			if strings.Contains(string(out), pattern) {
				return true
			}
		}
	}
	return false
}

// portAvailable checks lsof and verifies the port can be bound on all interfaces.
func portAvailable(port int) bool {
	if portHasListeners(port) {
		return false
	}
	return portBindable(port)
}

func portBindable(port int) bool {
	addr := fmt.Sprintf(":%d", port)
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return false
	}
	_ = ln.Close()
	// Brief pause then re-check to reduce bind races with other dev servers starting.
	time.Sleep(50 * time.Millisecond)
	ln2, err := net.Listen("tcp", addr)
	if err != nil {
		return false
	}
	_ = ln2.Close()
	return true
}

func tryReclaimPort(projectID string, port int) bool {
	pattern := staleViteMatchPattern(projectID)
	if !portListenersMatchPattern(port, pattern) {
		return false
	}
	killPortListeners(port)
	waitForPortFree(port, 2*time.Second)
	return portBindable(port)
}
