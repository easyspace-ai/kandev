package skills

import (
	"embed"
	"fmt"
	"io/fs"
	"path/filepath"
	"strings"

	"gopkg.in/yaml.v3"
)

//go:embed bundled
var bundledFS embed.FS

// BundledSpec describes one embedded design skill.
type BundledSpec struct {
	Slug        string
	Name        string
	Description string
	Version     string
	Content     string
}

// LoadBundled reads all embedded design skills from bundled/*/SKILL.md.
func LoadBundled() ([]BundledSpec, error) {
	entries, err := fs.ReadDir(bundledFS, "bundled")
	if err != nil {
		return nil, fmt.Errorf("read bundled skills dir: %w", err)
	}
	var specs []BundledSpec
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		slug := entry.Name()
		path := filepath.Join("bundled", slug, "SKILL.md")
		raw, err := bundledFS.ReadFile(path)
		if err != nil {
			return nil, fmt.Errorf("read skill %s: %w", slug, err)
		}
		spec, err := parseBundledSkill(slug, string(raw))
		if err != nil {
			return nil, err
		}
		specs = append(specs, spec)
	}
	if len(specs) == 0 {
		return nil, fmt.Errorf("no bundled design skills found")
	}
	return specs, nil
}

func parseBundledSkill(slug, raw string) (BundledSpec, error) {
	body := raw
	var front struct {
		Name        string `yaml:"name"`
		Description string `yaml:"description"`
		Kandev      struct {
			Version string `yaml:"version"`
		} `yaml:"kandev"`
	}
	if strings.HasPrefix(raw, "---") {
		parts := strings.SplitN(raw, "---", 3)
		if len(parts) >= 3 {
			if err := yaml.Unmarshal([]byte(parts[1]), &front); err != nil {
				return BundledSpec{}, fmt.Errorf("parse frontmatter for %s: %w", slug, err)
			}
			body = strings.TrimSpace(parts[2])
		}
	}
	name := front.Name
	if name == "" {
		name = slug
	}
	return BundledSpec{
		Slug:        slug,
		Name:        name,
		Description: front.Description,
		Version:     front.Kandev.Version,
		Content:     body,
	}, nil
}
