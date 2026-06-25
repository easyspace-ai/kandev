package devserver

import (
	"fmt"
	"net"
	"strings"
	"testing"

	"github.com/kandev/kandev/internal/design/fs"
)

func TestIsPortConflict(t *testing.T) {
	cases := []struct {
		errOut string
		want   bool
	}{
		{"Port 5219 is already in use", true},
		{"Error: listen EADDRINUSE: address already in use", true},
		{"strict port option is already in use", true},
		{"missing module", false},
	}
	for _, tc := range cases {
		if got := isPortConflict(tc.errOut); got != tc.want {
			t.Fatalf("isPortConflict(%q) = %v, want %v", tc.errOut, got, tc.want)
		}
	}
}

func TestKillStaleProjectVitePattern(t *testing.T) {
	projectID := "af99ad55-937e-4cf2-8b2a-5c52d234e142"
	want := "projects/" + projectID + "/preview"
	got := staleViteMatchPattern(projectID)
	if got != want {
		t.Fatalf("staleViteMatchPattern() = %q, want %q", got, want)
	}
	if strings.HasPrefix(got, "-") {
		t.Fatalf("staleViteMatchPattern() must not start with '-', got %q", got)
	}
	if !strings.Contains(fs.PreviewBasePath(projectID), got) {
		t.Fatalf("pattern %q should match preview base %q", got, fs.PreviewBasePath(projectID))
	}
}

func TestAllocatePortSkipsUsedAndConflicted(t *testing.T) {
	m := NewManager(5200, 100, nil)
	m.servers["a"] = &DevServer{Port: 5200}
	m.servers["b"] = &DevServer{Port: 5201}

	skip := map[int]bool{5202: true}
	port, err := m.allocatePort("new-project", skip)
	if err != nil {
		t.Fatal(err)
	}
	if port < 5203 {
		t.Fatalf("expected port >= 5203, got %d", port)
	}
}

func TestAllocatePortSkipsReservedByOtherProjects(t *testing.T) {
	m := NewManager(5300, 3, nil)
	m.servers["other-a"] = &DevServer{Port: 5300}
	m.servers["other-b"] = &DevServer{Port: 5301}
	m.servers["other-c"] = &DevServer{Port: 5302}

	_, err := m.allocatePort("mine", nil)
	var exhausted *PortExhaustedError
	if !AsPortExhausted(err, &exhausted) {
		t.Fatalf("expected PortExhaustedError, got %v", err)
	}
	if len(exhausted.ReservedPorts) != 3 {
		t.Fatalf("expected 3 reserved ports, got %v", exhausted.ReservedPorts)
	}
}

func TestPortBindableDetectsOccupiedPort(t *testing.T) {
	ln, err := net.Listen("tcp", ":0")
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = ln.Close() }()
	port := ln.Addr().(*net.TCPAddr).Port

	if portBindable(port) {
		t.Fatalf("portBindable(%d) = true while port is bound", port)
	}
	if portAvailable(port) {
		t.Fatalf("portAvailable(%d) = true while port is bound", port)
	}
}

func TestPortRangeStatus(t *testing.T) {
	m := NewManager(5400, 5, nil)
	m.servers["p1"] = &DevServer{Port: 5400}

	status := m.PortRangeStatus()
	if status.BasePort != 5400 || status.RangeEnd != 5405 {
		t.Fatalf("unexpected range: %+v", status)
	}
	if status.ReservedCount != 1 {
		t.Fatalf("expected 1 reserved port, got %d", status.ReservedCount)
	}
	if status.AvailableCount+status.OccupiedCount+status.ReservedCount != 5 {
		t.Fatalf("counts should sum to range size: %+v", status)
	}
}

func TestRecoveryHint(t *testing.T) {
	err := fmt.Errorf("wrap: %w", &PortExhaustedError{BasePort: 5200, RangeEnd: 5300})
	hint := RecoveryHint(err)
	if !strings.Contains(hint, "5200-5299") {
		t.Fatalf("expected range in hint, got %q", hint)
	}
}

func TestPortExhaustedErrorMessage(t *testing.T) {
	err := &PortExhaustedError{
		BasePort:      5200,
		RangeEnd:      5300,
		OccupiedPorts: []int{5200, 5201},
		ReservedPorts: []int{5202},
	}
	msg := err.Error()
	if !strings.Contains(msg, "5200-5299") {
		t.Fatalf("expected range in error, got %q", msg)
	}
}
