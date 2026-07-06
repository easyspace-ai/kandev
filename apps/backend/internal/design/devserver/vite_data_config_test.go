package devserver

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPatchViteDataConfigAddsTokenPluginAndProxy(t *testing.T) {
	in := `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import luckableSourceAnnotations from "./.luckable/vite-plugin-source-annotations.js";

export default defineConfig({
  plugins: [
    luckableSourceAnnotations(),
    react(),
  ],
  server: {
    port: 5173,
    host: true,
  },
});
`
	out, changed := patchViteDataConfig(in)
	if !changed {
		t.Fatal("expected changed=true")
	}
	if !strings.Contains(out, "luckableDataTokenPlugin()") {
		t.Fatalf("missing token plugin: %s", out)
	}
	if !strings.Contains(out, `"/__luckable"`) {
		t.Fatalf("missing __luckable proxy: %s", out)
	}
	if !strings.Contains(out, `"/api"`) {
		t.Fatalf("missing /api proxy: %s", out)
	}
}

func TestPatchViteDataConfigAddsPreviewBypass(t *testing.T) {
	in := `const backendUrl = "http://127.0.0.1:7777";
export default defineConfig({
  server: {
    proxy: {
      "/api": {
        target: backendUrl,
        changeOrigin: true,
      },
      "/__luckable": {
        target: backendUrl,
        changeOrigin: true,
      },
    },
  },
});
`
	out, changed := patchViteDataConfig(in)
	if !changed {
		t.Fatal("expected changed=true")
	}
	if !strings.Contains(out, previewBypassMarker) {
		t.Fatalf("missing preview bypass helper: %s", out)
	}
	if !strings.Contains(out, "bypass: luckablePreviewBypass") {
		t.Fatalf("missing bypass hook on /api proxy: %s", out)
	}
}

func TestEnsureRechartsOptimizeDeps(t *testing.T) {
	in := `export default defineConfig({
  optimizeDeps: {
    exclude: ["@luckable/data"],
  },
});
`
	out, changed := ensureRechartsOptimizeDeps(in)
	if !changed {
		t.Fatal("expected changed=true")
	}
	if !strings.Contains(out, dashboardOptimizeMarker) {
		t.Fatalf("missing react-grid-layout include: %s", out)
	}
	if !strings.Contains(out, rechartsOptimizeMarker) {
		t.Fatalf("missing recharts include: %s", out)
	}
	out2, changed2 := ensureRechartsOptimizeDeps(out)
	if changed2 {
		t.Fatal("expected idempotent second pass")
	}
	_ = out2
}

func TestEnsureDataAPIViteConfigIdempotent(t *testing.T) {
	dir := t.TempDir()
	cfg := `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
});
`
	path := filepath.Join(dir, "vite.config.ts")
	if err := os.WriteFile(path, []byte(cfg), 0644); err != nil {
		t.Fatal(err)
	}

	changed, err := EnsureDataAPIViteConfig(dir)
	if err != nil {
		t.Fatal(err)
	}
	if !changed {
		t.Fatal("expected first patch to change config")
	}

	changedAgain, err := EnsureDataAPIViteConfig(dir)
	if err != nil {
		t.Fatal(err)
	}
	if changedAgain {
		t.Fatal("expected second patch to be no-op")
	}
}
