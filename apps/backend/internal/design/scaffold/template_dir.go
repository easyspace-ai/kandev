package scaffold

import (
	"os"
	"path/filepath"
	"runtime"
)

// ResolveTemplateDir locates the directory that contains the vite-react base
// template and category overlays. Mirrors luckable's findTemplateDir with
// kandev-specific fallbacks (repo templates/design, monorepo luckable/templates).
func ResolveTemplateDir(homeDir string) string {
	if env := os.Getenv("KANDEV_DESIGN_TEMPLATES_DIR"); env != "" {
		if hasBaseTemplate(env) {
			return env
		}
	}

	candidates := []string{
		filepath.Join(homeDir, "templates", "design"),
		"../../templates/design",
		"../../../templates/design",
		"../../../../templates/design",
		"../../../../../templates/design",
		"../../../luckable/templates",
		"../../../../luckable/templates",
	}

	if _, file, _, ok := runtime.Caller(0); ok {
		dir := filepath.Dir(file)
		for range 6 {
			candidates = append(candidates,
				filepath.Join(dir, "templates", "design"),
				filepath.Join(dir, "..", "templates", "design"),
				filepath.Join(dir, "..", "..", "templates", "design"),
				filepath.Join(dir, "..", "..", "..", "templates", "design"),
				filepath.Join(dir, "..", "..", "..", "..", "templates", "design"),
				filepath.Join(dir, "..", "..", "..", "..", "luckable", "templates"),
			)
			dir = filepath.Join(dir, "..")
		}
	}

	if exe, err := os.Executable(); err == nil && exe != "" {
		exeDir := filepath.Dir(exe)
		candidates = append(candidates,
			filepath.Join(exeDir, "templates", "design"),
			filepath.Join(exeDir, "..", "templates", "design"),
			filepath.Join(exeDir, "..", "..", "templates", "design"),
		)
	}

	for _, dir := range candidates {
		abs, err := filepath.Abs(dir)
		if err != nil {
			continue
		}
		if hasBaseTemplate(abs) {
			return abs
		}
	}

	return filepath.Join(homeDir, "templates", "design")
}

func hasBaseTemplate(dir string) bool {
	_, err := os.Stat(filepath.Join(dir, baseTemplate))
	return err == nil
}
