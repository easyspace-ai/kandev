package visualedit

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestEnsureSourceAnnotationsPluginInstallsPluginFile(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "vite.config.ts"), []byte(`export default {}`), 0644); err != nil {
		t.Fatal(err)
	}

	changed, err := EnsureSourceAnnotationsPlugin(dir)
	if err != nil {
		t.Fatal(err)
	}
	if !changed {
		t.Fatal("expected changed=true on first install")
	}
	if _, err := os.Stat(filepath.Join(dir, ".luckable", "vite-plugin-source-annotations.js")); err != nil {
		t.Fatalf("plugin file not written: %v", err)
	}

	changedAgain, err := EnsureSourceAnnotationsPlugin(dir)
	if err != nil {
		t.Fatal(err)
	}
	if changedAgain {
		t.Fatal("expected changed=false when already installed")
	}
}

func TestEnsurePlatformViteConfigWritesWrapper(t *testing.T) {
	dir := t.TempDir()
	viteConfig := `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});
`
	if err := os.WriteFile(filepath.Join(dir, "vite.config.ts"), []byte(viteConfig), 0644); err != nil {
		t.Fatal(err)
	}

	changed, err := EnsurePlatformViteConfig(dir)
	if err != nil {
		t.Fatal(err)
	}
	if !changed {
		t.Fatal("expected changed=true on first write")
	}

	platformPath := filepath.Join(dir, platformConfigName)
	data, err := os.ReadFile(platformPath)
	if err != nil {
		t.Fatal(err)
	}
	text := string(data)
	if !strings.Contains(text, "luckableSourceAnnotations()") {
		t.Fatalf("platform config missing plugin: %s", text)
	}
	if !strings.Contains(text, `import userConfig from "./vite.config.ts"`) {
		t.Fatalf("platform config missing user import: %s", text)
	}

	userData, err := os.ReadFile(filepath.Join(dir, "vite.config.ts"))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(userData), "luckableSourceAnnotations()") {
		t.Fatalf("expected legacy plugin stripped from user config: %s", userData)
	}

	changedAgain, err := EnsurePlatformViteConfig(dir)
	if err != nil {
		t.Fatal(err)
	}
	if changedAgain {
		t.Fatal("expected changed=false when platform config unchanged")
	}
}

func TestSourcePluginUsesServeCommandGate(t *testing.T) {
	if !strings.Contains(sourcePluginJS, `config.command === "serve"`) {
		t.Fatal("source plugin must gate on config.command === serve, not NODE_ENV")
	}
	if strings.Contains(sourcePluginJS, "process.env.NODE_ENV === \"production\"") {
		t.Fatal("source plugin must not gate on NODE_ENV=production")
	}
}

func TestPatchViteConfigAddsPluginBeforeReact(t *testing.T) {
	in := `export default { plugins: [react()] };`
	out, changed := patchViteConfig(in)
	if !changed {
		t.Fatal("expected changed")
	}
	if !strings.Contains(out, "luckableSourceAnnotations(),\n    react()") {
		t.Fatalf("unexpected patch: %s", out)
	}
}
