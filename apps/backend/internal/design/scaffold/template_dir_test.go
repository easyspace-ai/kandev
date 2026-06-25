package scaffold

import (
	"os"
	"path/filepath"
	"testing"
)

func TestResolveTemplateDir_FindsRepoTemplates(t *testing.T) {
	dir := ResolveTemplateDir(t.TempDir())
	if !hasBaseTemplate(dir) {
		t.Fatalf("ResolveTemplateDir() = %q, expected directory containing %q", dir, baseTemplate)
	}
}

func TestResolveTemplateDir_RespectsEnvOverride(t *testing.T) {
	root := t.TempDir()
	base := filepath.Join(root, baseTemplate)
	if err := os.MkdirAll(base, 0o755); err != nil {
		t.Fatalf("mkdir base template: %v", err)
	}
	t.Setenv("KANDEV_DESIGN_TEMPLATES_DIR", root)

	got := ResolveTemplateDir(t.TempDir())
	if got != root {
		t.Fatalf("ResolveTemplateDir() = %q, want %q", got, root)
	}
}
