import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import luckableSourceAnnotations from "./.luckable/vite-plugin-source-annotations.js";
import path from "path";
import { fileURLToPath } from "url";

const root = path.dirname(fileURLToPath(import.meta.url));
const dataPkg = path.join(root, "node_modules", "@luckable", "data", "src", "index.ts");
const typesPkg = path.join(root, "node_modules", "@luckable", "types", "src", "index.ts");
const dashboardKitPkg = path.join(root, "node_modules", "@luckable", "dashboard-kit", "src", "index.tsx");
const uiPkg = path.join(root, "node_modules", "@luckable", "ui", "src");

const rawBase = process.env.LUCKABLE_BASE_PATH || "/";
const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
const hmrPath =
  base === "/"
    ? "/__hmr"
    : `${base.replace(/\/$/, "")}/__hmr`.replace(/\/+/g, "/");

const backendPort = process.env.LUCKABLE_SERVER_PORT || "7777";
const backendUrl = process.env.LUCKABLE_BACKEND_URL || `http://127.0.0.1:${backendPort}`;

function luckableDataTokenPlugin(): Plugin {
  return {
    name: "luckable-data-token",
    transformIndexHtml(html) {
      const token = process.env.LUCKABLE_DATA_TOKEN || "";
      const projectId = process.env.LUCKABLE_PROJECT_ID || "";
      if (!token && !projectId) return html;
      const snippet = `<script>(function(){var t=${JSON.stringify(token)};var p=${JSON.stringify(projectId)};if(p)window.__LUCKABLE_PROJECT_ID=p;if(t){window.__LUCKABLE_DATA_TOKEN=t;window.__DOABLE_DATA_TOKEN=t;}})();</script>`;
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

function luckablePreviewBypass(req) {
  const url = req.url ?? "";
  if (url.includes("/preview/")) return url;
}

export default defineConfig({
  base,
  plugins: [
    luckableDataTokenPlugin(),
    luckableSourceAnnotations(),
    react(),
  ],
  resolve: {
    alias: {
      "@luckable/data": dataPkg,
      "@doable/data": dataPkg,
      "@luckable/types": typesPkg,
      "@luckable/dashboard-kit": dashboardKitPkg,
      "@luckable/ui": uiPkg,
    },
  },
  optimizeDeps: {
    // recharts imports lodash/* as default ESM; pre-bundle to apply CJS interop.
    include: ["recharts", "react-grid-layout", "react-draggable"],
    exclude: [
      "@luckable/data",
      "@doable/data",
      "@luckable/types",
      "@luckable/dashboard-kit",
      "@luckable/ui",
    ],
  },
  server: {
    port: 5173,
    host: true,
    hmr: {
      path: hmrPath,
    },
    proxy: {
      "/api": {
        target: backendUrl,
        changeOrigin: true,
        bypass: luckablePreviewBypass,
      },
      "/__luckable": {
        target: backendUrl,
        changeOrigin: true,
      },
    },
  },
});
