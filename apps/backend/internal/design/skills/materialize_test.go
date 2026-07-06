package skills

import (
	"os"
	"path/filepath"
	"testing"
)

func TestMaterializeHomeAndCopyToProject(t *testing.T) {
	home := t.TempDir()
	if err := MaterializeHome(home); err != nil {
		t.Fatalf("MaterializeHome: %v", err)
	}
	for _, slug := range DefaultSkillIDs {
		path := filepath.Join(home, DirName, slug, "SKILL.md")
		if _, err := os.Stat(path); err != nil {
			t.Fatalf("expected skill file %s: %v", path, err)
		}
	}
	project := t.TempDir()
	if err := CopyToProject(project, home); err != nil {
		t.Fatalf("CopyToProject: %v", err)
	}
	for _, slug := range DefaultSkillIDs {
		for _, subdir := range []string{".agents/skills", ".pi/agent/skills", ".whale/skills"} {
			path := filepath.Join(project, subdir, slug, "SKILL.md")
			if _, err := os.Stat(path); err != nil {
				t.Fatalf("expected project skill %s: %v", path, err)
			}
		}
	}
}

func TestLoadBundled(t *testing.T) {
	specs, err := LoadBundled()
	if err != nil {
		t.Fatalf("LoadBundled: %v", err)
	}
	if len(specs) < 4 {
		t.Fatalf("expected at least 4 bundled skills, got %d", len(specs))
	}
}
