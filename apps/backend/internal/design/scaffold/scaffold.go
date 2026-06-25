// Package scaffold handles project initialization from templates.
package scaffold

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"

	"github.com/kandev/kandev/internal/common/logger"
	"github.com/kandev/kandev/internal/design/devserver"
	"github.com/kandev/kandev/internal/design/projectdata"
	"github.com/kandev/kandev/internal/design/templates"
	"github.com/kandev/kandev/internal/design/visualedit"
	"go.uber.org/zap"
)

const baseTemplate = "vite-react"

// Manager handles project scaffolding.
type Manager struct {
	templateDir string
	log         *logger.Logger
}

// NewManager creates a new scaffold manager.
// templateDir should point to the templates directory (e.g., "../../templates").
func NewManager(templateDir string, log *logger.Logger) *Manager {
	return &Manager{templateDir: templateDir, log: log}
}

// InitProject initializes a new project from the given built-in template id.
func (m *Manager) InitProject(projectPath, templateID string) error {
	tpl, err := templates.Get(templateID)
	if err != nil {
		return err
	}
	if err := m.copyTemplateTree(projectPath, tpl); err != nil {
		return err
	}
	if err := m.runNpmInstall(projectPath, tpl.ID); err != nil {
		return err
	}
	return m.finalizeProject(projectPath, tpl)
}

func (m *Manager) copyTemplateTree(projectPath string, tpl templates.Template) error {
	baseDir := filepath.Join(m.templateDir, baseTemplate)
	if _, err := os.Stat(baseDir); os.IsNotExist(err) {
		return fmt.Errorf("base template directory not found: %s", baseDir)
	}
	if err := copyDir(baseDir, projectPath); err != nil {
		return fmt.Errorf("copy base template: %w", err)
	}

	overlayDir := filepath.Join(m.templateDir, tpl.ScaffoldPath)
	if _, err := os.Stat(overlayDir); err == nil {
		if err := copyDir(overlayDir, projectPath); err != nil {
			return fmt.Errorf("copy template overlay: %w", err)
		}
	}

	switch tpl.ID {
	case string(templates.CategoryDashboard):
		if err := m.writeDashboardStarter(projectPath); err != nil {
			return fmt.Errorf("dashboard starter: %w", err)
		}
	default:
		if err := m.ensureWebStarter(projectPath); err != nil {
			return fmt.Errorf("web starter: %w", err)
		}
	}

	if err := m.writeProjectMeta(projectPath, tpl.ID); err != nil {
		m.log.Warn("failed to write project meta", zap.Error(err))
	}
	return nil
}

func (m *Manager) runNpmInstall(projectPath, templateID string) error {
	m.log.Info("running npm install", zap.String("path", projectPath), zap.String("template", templateID))
	cmd := exec.Command("npm", "install")
	cmd.Dir = projectPath
	cmd.Env = append(os.Environ(), "NODE_ENV=development")
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("npm install failed: %s: %w", string(output), err)
	}
	return nil
}

func (m *Manager) finalizeProject(projectPath string, tpl templates.Template) error {
	if pkgDir := devserver.FindPackagesDir(); pkgDir != "" {
		if err := devserver.LinkDataPackage(projectPath, pkgDir); err != nil {
			m.log.Warn("failed to link @luckable/data during scaffold", zap.Error(err))
		}
	}

	if tpl.ID == string(templates.CategoryDashboard) {
		if err := m.initDataLayout(projectPath); err != nil {
			m.log.Warn("failed to init data layout", zap.Error(err))
		}
	}

	if _, err := visualedit.EnsureSourceAnnotationsPlugin(projectPath); err != nil {
		m.log.Warn("source annotations plugin install failed", zap.Error(err))
	}
	if _, err := visualedit.EnsurePlatformViteConfig(projectPath); err != nil {
		m.log.Warn("platform vite config write failed", zap.Error(err))
	}

	m.log.Info("project initialized", zap.String("path", projectPath), zap.String("template", tpl.ID))
	return nil
}

func (m *Manager) writeProjectMeta(projectPath, templateID string) error {
	metaDir := filepath.Join(projectPath, ".luckable")
	if err := os.MkdirAll(metaDir, 0o755); err != nil {
		return err
	}
	raw, _ := json.MarshalIndent(map[string]string{
		"templateId":  templateID,
		"frameworkId": "vite-react",
	}, "", "  ")
	return os.WriteFile(filepath.Join(metaDir, "project.json"), raw, 0o644)
}

func (m *Manager) ensureWebStarter(projectPath string) error {
	srcDir := filepath.Join(projectPath, "src")
	if _, err := os.Stat(filepath.Join(srcDir, "App.tsx")); err == nil {
		return m.writeSharedConfig(projectPath, false)
	}
	return m.writeSharedConfig(projectPath, false)
}

func (m *Manager) writeSharedConfig(projectPath string, includeDashboardSources bool) error {
	tsconfigInclude := `["src"]`
	if includeDashboardSources {
		tsconfigInclude = `["src", "data/dashboards/*.json"]`
	}
	if err := os.WriteFile(filepath.Join(projectPath, "tsconfig.json"), []byte(`{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true,
    "resolveJsonModule": true
  },
  "include": `+tsconfigInclude+`
}
`), 0o644); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(projectPath, "postcss.config.mjs"), []byte(`export default {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};
`), 0o644)
}

func (m *Manager) writeDashboardStarter(projectPath string) error {
	srcDir := filepath.Join(projectPath, "src")
	if err := os.MkdirAll(srcDir, 0o755); err != nil {
		return err
	}

	if err := os.WriteFile(filepath.Join(srcDir, "main.tsx"), []byte(`import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
`), 0o644); err != nil {
		return err
	}

	if err := os.WriteFile(filepath.Join(srcDir, "App.tsx"), []byte(dashboardAppTSX), 0o644); err != nil {
		return err
	}

	if err := os.WriteFile(filepath.Join(srcDir, "index.css"), []byte(dashboardIndexCSS), 0o644); err != nil {
		return err
	}

	return m.writeSharedConfig(projectPath, true)
}

const dashboardAppTSX = `import { useCallback, useEffect, useState } from "react";
import dashboardSpec from "../data/dashboards/main.json";
import { Dashboard } from "@luckable/dashboard-kit";
import { db } from "@luckable/data";
import type { DashboardPanel, DashboardSpec, DataQueryResult } from "@luckable/types";

const initialSpec = dashboardSpec as DashboardSpec;

const client = {
  query: async (
    sql: string,
    params?: unknown[],
  ): Promise<DataQueryResult> => {
    const result = await db.query(sql, params ?? []);
    return {
      ok: result.ok,
      rows: result.rows,
      rowCount: result.rowCount,
      fields: result.fields,
      truncated: result.truncated ?? false,
      elapsed_ms: result.elapsed_ms,
    };
  },
};

function App() {
  const [spec, setSpec] = useState<DashboardSpec>(initialSpec);
  const [editMode, setEditMode] = useState(false);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const msg = event.data as { type?: string; enabled?: boolean; spec?: DashboardSpec };
      if (!msg?.type?.startsWith("dashboard:")) return;
      if (msg.type === "dashboard:set-edit-mode") {
        setEditMode(!!msg.enabled);
      }
      if (msg.type === "dashboard:update-spec" && msg.spec) {
        setSpec(msg.spec);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  const handleLayoutChange = useCallback((panels: DashboardPanel[]) => {
    const next = { ...spec, panels };
    setSpec(next);
    window.parent.postMessage({ type: "dashboard:layout-change", spec: next }, "*");
  }, [spec]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[1400px] space-y-5 p-6">
        <header className="space-y-1">
          <h1 className="bg-gradient-to-r from-violet-600 to-sky-600 bg-clip-text text-3xl font-bold tracking-tight text-transparent">
            {spec.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {editMode
              ? "编辑模式 — 拖拽面板调整布局，点击数据库图标查看数据源"
              : "数据看板 — 点击数据库图标可查看各面板数据源"}
          </p>
        </header>
        <Dashboard
          spec={spec}
          client={client}
          editMode={editMode}
          onLayoutChange={editMode ? handleLayoutChange : undefined}
        />
      </div>
    </div>
  );
}

export default App;
`

const dashboardIndexCSS = `@import "tailwindcss";

@source "../node_modules/@luckable/dashboard-kit/src/**/*.{ts,tsx}";
@source "../node_modules/@luckable/ui/src/**/*.{ts,tsx}";

:root {
  --background: oklch(0.985 0.005 280);
  --foreground: oklch(0.2 0.02 280);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.2 0.02 280);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.2 0.02 280);
  --primary: oklch(0.55 0.22 280);
  --primary-foreground: oklch(0.98 0.01 280);
  --secondary: oklch(0.96 0.01 280);
  --secondary-foreground: oklch(0.25 0.02 280);
  --muted: oklch(0.96 0.008 280);
  --muted-foreground: oklch(0.5 0.02 280);
  --accent: oklch(0.62 0.18 250);
  --accent-foreground: oklch(0.98 0 0);
  --destructive: oklch(0.58 0.22 27);
  --border: oklch(0.9 0.01 280);
  --input: oklch(0.9 0.01 280);
  --ring: oklch(0.65 0.15 280);
  --radius: 0.5rem;
  --chart-1: oklch(0.6 0.22 280);
  --chart-2: oklch(0.62 0.18 230);
  --chart-3: oklch(0.65 0.17 160);
  --chart-4: oklch(0.72 0.16 75);
  --chart-5: oklch(0.6 0.2 25);
  --chart-6: oklch(0.55 0.15 320);
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --radius-sm: var(--radius);
  --radius-md: var(--radius);
  --radius-lg: var(--radius);
}

body {
  background-image: radial-gradient(ellipse 80% 60% at 50% -20%, oklch(0.92 0.04 280 / 0.5), transparent);
}
`

func (m *Manager) initDataLayout(projectPath string) error {
	dataRoot := filepath.Join(projectPath, projectdata.DataDirName)
	for _, sub := range []string{projectdata.FilesSubdir, projectdata.DashboardsSubdir, projectdata.SemanticSubdir, projectdata.SemanticSubdir + "/transforms", projectdata.MigrationsSubdir} {
		if err := os.MkdirAll(filepath.Join(dataRoot, sub), 0o755); err != nil {
			return err
		}
	}
	cfgPath := filepath.Join(dataRoot, projectdata.PlyDBConfigName)
	if _, err := os.Stat(cfgPath); os.IsNotExist(err) {
		raw, _ := json.MarshalIndent(projectdata.DefaultPlyDBConfig(), "", "  ")
		if err := os.WriteFile(cfgPath, raw, 0o644); err != nil {
			return err
		}
	}
	dashPath := filepath.Join(dataRoot, projectdata.DashboardsSubdir, "main.json")
	if _, err := os.Stat(dashPath); os.IsNotExist(err) {
		if err := m.writeDefaultSemantic(dataRoot); err != nil {
			return err
		}
		defaultDash := []byte(`{
  "title": "电商数据看板",
  "refresh": "30s",
  "panels": [
    {
      "id": "kpi-gmv",
      "title": "GMV 成交总额",
      "query": "SELECT SUM(amount) AS gmv FROM (VALUES (128900.0), (96200.0), (84500.0), (71200.0)) AS t(amount)",
      "binding": { "kind": "catalog", "catalog": "app", "query": "SELECT SUM(amount) AS gmv FROM (VALUES (128900.0), (96200.0), (84500.0), (71200.0)) AS t(amount)" },
      "refresh": { "interval": "30s", "onMount": true },
      "viz": { "type": "stat", "y": "gmv" },
      "grid": { "x": 0, "y": 0, "w": 3, "h": 2 }
    },
    {
      "id": "kpi-orders",
      "title": "今日订单",
      "query": "SELECT COUNT(*) AS orders FROM (VALUES (1),(2),(3),(4),(5)) AS t(n)",
      "binding": { "kind": "catalog", "catalog": "app", "query": "SELECT COUNT(*) AS orders FROM (VALUES (1),(2),(3),(4),(5)) AS t(n)" },
      "refresh": { "interval": "30s", "onMount": true },
      "viz": { "type": "stat", "y": "orders" },
      "grid": { "x": 3, "y": 0, "w": 3, "h": 2 }
    },
    {
      "id": "bar-daily",
      "title": "近7日销售额",
      "query": "SELECT day_label, revenue FROM (VALUES ('周一', 52000), ('周二', 48000), ('周三', 61000), ('周四', 55000), ('周五', 72000), ('周六', 89000), ('周日', 78000)) AS t(day_label, revenue)",
      "binding": { "kind": "catalog", "catalog": "app", "query": "SELECT day_label, revenue FROM (VALUES ('周一', 52000), ('周二', 48000), ('周三', 61000), ('周四', 55000), ('周五', 72000), ('周六', 89000), ('周日', 78000)) AS t(day_label, revenue)" },
      "refresh": { "interval": "1m", "onMount": true },
      "viz": { "type": "bar", "x": "day_label", "y": "revenue" },
      "grid": { "x": 0, "y": 2, "w": 6, "h": 4 }
    },
    {
      "id": "table-orders",
      "title": "最新订单",
      "query": "SELECT order_id, product, amount, status FROM (VALUES ('ORD-1001', '无线耳机', 299.0, '已发货'), ('ORD-1002', '运动跑鞋', 459.0, '待发货')) AS orders(order_id, product, amount, status)",
      "binding": { "kind": "catalog", "catalog": "app", "query": "SELECT order_id, product, amount, status FROM (VALUES ('ORD-1001', '无线耳机', 299.0, '已发货'), ('ORD-1002', '运动跑鞋', 459.0, '待发货')) AS orders(order_id, product, amount, status)" },
      "refresh": { "interval": "30s", "onMount": true },
      "viz": { "type": "table" },
      "grid": { "x": 6, "y": 2, "w": 6, "h": 4 }
    }
  ]
}`)
		_ = os.WriteFile(dashPath, defaultDash, 0o644)
	}
	gitignore := filepath.Join(dataRoot, ".gitignore")
	if _, err := os.Stat(gitignore); os.IsNotExist(err) {
		_ = os.WriteFile(gitignore, []byte("app.db\n*.duckdb\n"), 0o644)
	}
	return nil
}

func (m *Manager) writeDefaultSemantic(dataRoot string) error {
	transformsDir := filepath.Join(dataRoot, projectdata.SemanticSubdir, "transforms")
	if err := os.MkdirAll(transformsDir, 0o755); err != nil {
		return err
	}
	transformPath := filepath.Join(transformsDir, "sales_summary.sql")
	if _, err := os.Stat(transformPath); os.IsNotExist(err) {
		sql := `SELECT region, SUM(amount) AS total_amount
FROM (VALUES ('North', 42000), ('South', 31800)) AS sales(region, amount)
GROUP BY region`
		if err := os.WriteFile(transformPath, []byte(sql), 0o644); err != nil {
			return err
		}
	}
	modelsPath := filepath.Join(dataRoot, projectdata.SemanticSubdir, "models.json")
	if _, err := os.Stat(modelsPath); os.IsNotExist(err) {
		models := map[string]any{
			"sales_summary": map[string]any{
				"sql":         "transforms/sales_summary.sql",
				"depends":     []string{},
				"description": "Regional revenue totals from sample sales data",
			},
		}
		raw, _ := json.MarshalIndent(models, "", "  ")
		if err := os.WriteFile(modelsPath, raw, 0o644); err != nil {
			return err
		}
	}
	return nil
}

func copyDir(src, dst string) error {
	return filepath.Walk(src, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(src, path)
		target := filepath.Join(dst, rel)
		if info.IsDir() {
			return os.MkdirAll(target, info.Mode())
		}
		return copyFile(path, target)
	})
}

func copyFile(src, dst string) error {
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer func() { _ = in.Close() }()

	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer func() { _ = out.Close() }()

	_, err = io.Copy(out, in)
	return err
}
