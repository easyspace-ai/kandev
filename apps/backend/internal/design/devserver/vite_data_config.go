package devserver

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

const (
	dataTokenPluginMarker   = "luckableDataTokenPlugin"
	dataProxyMarker         = `"/__luckable"`
	previewBypassMarker     = "luckablePreviewBypass"
	rechartsOptimizeMarker  = `include: ["recharts"`
	dashboardOptimizeMarker = `"react-grid-layout"`
)

var (
	pluginTypeImport = regexp.MustCompile(`import\s+\{\s*defineConfig(?:\s*,\s*type\s+Plugin)?\s*\}\s+from\s+"vite"`)
	defineConfigRe   = regexp.MustCompile(`(?m)^export\s+default\s+defineConfig\s*\(`)
	pluginsArrayRe   = regexp.MustCompile(`plugins\s*:\s*\[`)
)

const viteDataBootstrap = `
const backendPort = process.env.LUCKABLE_SERVER_PORT || "7777";
const backendUrl = process.env.LUCKABLE_BACKEND_URL || ` + "`http://127.0.0.1:${backendPort}`" + `;

function luckableDataTokenPlugin(): Plugin {
  return {
    name: "luckable-data-token",
    transformIndexHtml(html) {
      const token = process.env.LUCKABLE_DATA_TOKEN || "";
      const projectId = process.env.LUCKABLE_PROJECT_ID || "";
      if (!token && !projectId) return html;
      const snippet = "<script>(function(){var t=" + JSON.stringify(token) + ";var p=" + JSON.stringify(projectId) + ";if(p)window.__LUCKABLE_PROJECT_ID=p;if(t){window.__LUCKABLE_DATA_TOKEN=t;window.__DOABLE_DATA_TOKEN=t;}})();</script>";
      const lower = html.toLowerCase();
      const headIdx = lower.indexOf("<head>");
      if (headIdx >= 0) {
        const insertAt = headIdx + "<head>".length;
        return html.slice(0, insertAt) + snippet + html.slice(insertAt);
      }
      return snippet + html;
    },
  };
}
`

const previewBypassBootstrap = `
function luckablePreviewBypass(req) {
  const url = req.url ?? "";
  if (url.includes("/preview/")) return url;
}
`

const apiProxyBlock = `
      "/api": {
        target: backendUrl,
        changeOrigin: true,
        bypass: luckablePreviewBypass,
      },
      "/__luckable": {
        target: backendUrl,
        changeOrigin: true,
      },`

// EnsureDataAPIViteConfig patches vite.config so preview apps proxy data routes and inject tokens.
// Returns true when the config file was modified (dev server should restart).
func EnsureDataAPIViteConfig(projectPath string) (bool, error) {
	viteConfigPath := findViteConfigPath(projectPath)
	if viteConfigPath == "" {
		return false, nil
	}
	data, err := os.ReadFile(viteConfigPath)
	if err != nil {
		return false, nil
	}
	next, changed := patchViteDataConfig(string(data))
	if !changed {
		return false, nil
	}
	if err := os.WriteFile(viteConfigPath, []byte(next), 0644); err != nil {
		return false, err
	}
	clearViteOptimizeCache(projectPath)
	return true, nil
}

func clearViteOptimizeCache(projectPath string) {
	cacheDir := filepath.Join(projectPath, "node_modules", ".vite")
	_ = os.RemoveAll(cacheDir)
}

func findViteConfigPath(projectPath string) string {
	for _, name := range []string{"vite.config.ts", "vite.config.js", "vite.config.mjs"} {
		p := filepath.Join(projectPath, name)
		if _, err := os.Stat(p); err == nil {
			return p
		}
	}
	return ""
}

func ensureRechartsOptimizeDeps(viteConfig string) (string, bool) {
	if strings.Contains(viteConfig, dashboardOptimizeMarker) {
		return viteConfig, false
	}
	if !strings.Contains(viteConfig, "optimizeDeps:") {
		return viteConfig, false
	}
	const includeBlock = `include: ["recharts", "react-grid-layout", "react-draggable"],`
	if strings.Contains(viteConfig, `include: ["recharts"],`) {
		next := strings.Replace(viteConfig, `include: ["recharts"],`, includeBlock, 1)
		return next, true
	}
	const needle = "optimizeDeps: {"
	if !strings.Contains(viteConfig, needle) {
		return viteConfig, false
	}
	next := strings.Replace(viteConfig, needle, needle+`
    // CJS packages used by dashboard-kit; pre-bundle for default export interop.
    `+includeBlock, 1)
	return next, next != viteConfig
}

func ensurePreviewBypassFunction(viteConfig string) string {
	if strings.Contains(viteConfig, previewBypassMarker) {
		return viteConfig
	}
	if loc := defineConfigRe.FindStringIndex(viteConfig); loc != nil {
		return viteConfig[:loc[0]] + strings.TrimLeft(previewBypassBootstrap, "\n") + "\n" + viteConfig[loc[0]:]
	}
	return strings.TrimLeft(previewBypassBootstrap, "\n") + "\n" + viteConfig
}
