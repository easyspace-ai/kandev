package devserver

import (
	"os"
	"path/filepath"
	"testing"
)

func TestFindPackagesDirFromWalksUp(t *testing.T) {
	root := t.TempDir()
	pkgRoot := filepath.Join(root, "repo", "luckable", "packages", "data")
	if err := os.MkdirAll(pkgRoot, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(pkgRoot, "package.json"), []byte(`{"name":"@luckable/data"}`), 0644); err != nil {
		t.Fatal(err)
	}

	want := filepath.Join(root, "repo", "luckable", "packages")
	nested := filepath.Join(root, "repo", "luckable", "backend", "cmd", "luckable")
	if err := os.MkdirAll(nested, 0755); err != nil {
		t.Fatal(err)
	}
	if got := findPackagesDirFrom(nested); got != want {
		t.Fatalf("findPackagesDirFrom nested dir = %q, want %q", got, want)
	}
}

func TestFindPackagesDirEnvOverride(t *testing.T) {
	pkgDir := FindPackagesDir()
	if pkgDir == "" {
		t.Skip("packages dir not found in workspace")
	}

	t.Setenv("LUCKABLE_PACKAGES_DIR", pkgDir)
	if got := FindPackagesDir(); got != pkgDir {
		t.Fatalf("FindPackagesDir with env = %q, want %q", got, pkgDir)
	}
}
