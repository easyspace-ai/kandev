package devserver

import (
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
}
