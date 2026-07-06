package skills

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

const (
	projectAgentsSkillSubdir = ".agents/skills"
	projectPiSkillSubdir     = ".pi/agent/skills"
	projectWhaleSkillSubdir  = ".whale/skills"
)

// MaterializeHome writes bundled skills to <homeDir>/design-skills/<slug>/SKILL.md.
func MaterializeHome(homeDir string) error {
	if strings.TrimSpace(homeDir) == "" {
		return fmt.Errorf("home dir is required")
	}
	specs, err := LoadBundled()
	if err != nil {
		return err
	}
	root := filepath.Join(homeDir, DirName)
	for _, spec := range specs {
		if err := writeSkillFile(root, spec.Slug, spec.Content); err != nil {
			return err
		}
	}
	return nil
}

// CopyToProject copies home design-skills into .agents/skills, .pi/agent/skills,
// and .whale/skills so Cursor-style agents, Pi ACP, and Whale ACP can resolve bundled design skills.
func CopyToProject(projectPath, homeDir string) error {
	if strings.TrimSpace(projectPath) == "" {
		return nil
	}
	srcRoot := filepath.Join(homeDir, DirName)
	if _, err := os.Stat(srcRoot); err != nil {
		if os.IsNotExist(err) {
			if matErr := MaterializeHome(homeDir); matErr != nil {
				return matErr
			}
		} else {
			return fmt.Errorf("stat design skills home: %w", err)
		}
	}
	entries, err := os.ReadDir(srcRoot)
	if err != nil {
		return fmt.Errorf("read design skills home: %w", err)
	}
	for _, destRoot := range []string{
		filepath.Join(projectPath, projectAgentsSkillSubdir),
		filepath.Join(projectPath, projectPiSkillSubdir),
		filepath.Join(projectPath, projectWhaleSkillSubdir),
	} {
		for _, entry := range entries {
			if !entry.IsDir() {
				continue
			}
			slug := entry.Name()
			src := filepath.Join(srcRoot, slug, "SKILL.md")
			raw, err := os.ReadFile(src)
			if err != nil {
				return fmt.Errorf("read skill %s: %w", slug, err)
			}
			if err := writeSkillFile(destRoot, slug, string(raw)); err != nil {
				return err
			}
		}
	}
	return nil
}

func writeSkillFile(root, slug, body string) error {
	dir := filepath.Join(root, slug)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return fmt.Errorf("mkdir skill %s: %w", slug, err)
	}
	content := body
	if !strings.HasSuffix(content, "\n") {
		content += "\n"
	}
	path := filepath.Join(dir, "SKILL.md")
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		return fmt.Errorf("write %s: %w", path, err)
	}
	return nil
}
