package standalone_test

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/kandev/kandev/internal/design/standalone"
)

func TestRunPackageCopiesTree(t *testing.T) {
	root := t.TempDir()
	for _, rel := range []string{"data/mock.json", ".whale/config.json", "luckable.yaml", "dist/index.html"} {
		path := filepath.Join(root, rel)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte("x"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	out := filepath.Join(t.TempDir(), "pkg")
	if err := standalone.RunPackage(standalone.PackageOptions{ProjectRoot: root, OutputDir: out}); err != nil {
		t.Fatal(err)
	}
	for _, rel := range []string{"data/mock.json", ".whale/config.json", "luckable.yaml", "dist/index.html"} {
		if _, err := os.Stat(filepath.Join(out, rel)); err != nil {
			t.Fatalf("missing packaged file %s: %v", rel, err)
		}
	}
}
