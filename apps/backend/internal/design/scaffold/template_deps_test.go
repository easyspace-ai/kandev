package scaffold

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestViteReactTemplateHasDashboardKitRuntimeDeps(t *testing.T) {
	dir := ResolveTemplateDir("")
	if dir == "" {
		t.Skip("template dir not found")
	}
	raw, err := os.ReadFile(filepath.Join(dir, baseTemplate, "package.json"))
	if err != nil {
		t.Fatal(err)
	}
	var pkg struct {
		Dependencies         map[string]string `json:"dependencies"`
		OptionalDependencies map[string]string `json:"optionalDependencies"`
	}
	if err := json.Unmarshal(raw, &pkg); err != nil {
		t.Fatal(err)
	}
	required := []string{
		"lucide-react",
		"react-grid-layout",
		"react-resizable",
		"recharts",
		"react",
		"react-dom",
	}
	for _, dep := range required {
		if _, ok := pkg.Dependencies[dep]; !ok {
			t.Fatalf("vite-react template missing dependency %q", dep)
		}
	}
	for _, dep := range []string{"@luckable/dashboard-kit", "@luckable/data", "@luckable/types", "@luckable/ui"} {
		if _, ok := pkg.OptionalDependencies[dep]; !ok {
			t.Fatalf("vite-react template missing optionalDependency %q", dep)
		}
	}
}
