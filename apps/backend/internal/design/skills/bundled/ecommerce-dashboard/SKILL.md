---
name: ecommerce-dashboard
description: Edit dashboard-kit specs and KPI panels for Data Dashboard templates
kandev:
  system: true
  version: "1.0.0"
  default_for_roles: [designer, builder]
---

# E-commerce / data dashboard

Use this skill when the project template is **Data Dashboard** (`template=dashboard`).

## Stack (do not replace unless asked)

- UI: `@luckable/dashboard-kit` React components
- Data: PlyDB / project `data/` JSON specs (especially `data/dashboards/main.json`)
- Preview: Vite dev server in the Browser panel

Do **not** rewrite the page as a custom Chart.js app unless the user explicitly requests a different chart library.

## Preferred workflow

1. Read `data/dashboards/main.json` and existing panel definitions before editing.
2. Add or adjust KPI cards, charts, and tables via dashboard spec fields — not by replacing `App.tsx` with a new chart stack.
3. Use `design_read_file` / `design_write_file` (or project cwd edits) for spec and component files.
4. After dependency changes, run `design_run_command` with `npm install`.
5. Verify the Browser preview shows the updated dashboard.

## Blank / website templates

When `template=blank` or `template=website`, Recharts (if present) or template chart utilities are fine. Chart.js is optional — add it only when the user asks.

## Agent tools

- Prefer `design_*` MCP tools scoped to the design project path.
- Keep edits inside the project workspace; do not modify global Kandev config.
