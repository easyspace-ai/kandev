package devserver

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestLinkDataPackage(t *testing.T) {
	pkgDir := FindPackagesDir()
	if pkgDir == "" {
		t.Skip("packages dir not found")
	}
	root := t.TempDir()
	nodeModules := filepath.Join(root, "node_modules")
	if err := os.MkdirAll(nodeModules, 0755); err != nil {
		t.Fatal(err)
	}
	if err := LinkDataPackage(root, pkgDir); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"data", "types", "dashboard-kit", "ui"} {
		target := filepath.Join(root, "node_modules", "@luckable", name, "package.json")
		if _, err := os.Stat(target); err != nil {
			t.Fatalf("expected linked @luckable/%s package.json: %v", name, err)
		}
	}
	shim := filepath.Join(root, "node_modules", "@doable", "data", "package.json")
	if _, err := os.Stat(shim); err != nil {
		t.Fatalf("expected @doable/data shim: %v", err)
	}
	for _, dep := range dashboardKitRuntimeDepNames {
		target := filepath.Join(root, "node_modules", dep, "package.json")
		if _, err := os.Stat(target); err != nil {
			t.Fatalf("expected runtime dep %q after link: %v", dep, err)
		}
	}
}

func TestEnsureDashboardKitRuntimeDepsInstallsLucideReact(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "package.json"), []byte(`{"name":"test-project"}`), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(root, "node_modules"), 0755); err != nil {
		t.Fatal(err)
	}
	if err := ensureDashboardKitRuntimeDeps(root); err != nil {
		t.Fatal(err)
	}
	for _, dep := range dashboardKitRuntimeDepNames {
		target := filepath.Join(root, "node_modules", dep, "package.json")
		if _, err := os.Stat(target); err != nil {
			t.Fatalf("expected installed dep %q: %v", dep, err)
		}
	}

	raw, err := os.ReadFile(filepath.Join(root, "package.json"))
	if err != nil {
		t.Fatal(err)
	}
	var pkg struct {
		Dependencies map[string]string `json:"dependencies"`
	}
	if err := json.Unmarshal(raw, &pkg); err != nil {
		t.Fatal(err)
	}
	if _, ok := pkg.Dependencies["lucide-react"]; !ok {
		t.Fatal("expected lucide-react added to package.json dependencies")
	}
}
