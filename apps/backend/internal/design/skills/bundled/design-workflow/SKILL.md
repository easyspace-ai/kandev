---
name: design-workflow
description: Design workspace agent workflow — files, MCP tools, and Browser preview only
kandev:
  system: true
  version: "1.0.0"
  default_for_roles: [designer, builder]
---

# Design workspace workflow

Use this skill for all tasks inside a Kandev **Design** project (`/design/projects/...`).

## Do not use desktop Widget preview

- **Do not** call `visualize_show_widget`, `visualize_read_me`, or any **pi-generative-ui** / desktop Widget tools.
- **Do not** open floating macOS Widget windows — they are unrelated to the Design Browser preview.
- The only live preview is the project **Vite dev server** shown in the Design **Browser** panel.

## Correct workflow

1. Edit files in the project cwd (`src/App.tsx`, components, `data/`, etc.).
2. Use **`design_*` MCP tools** (`design_read_file`, `design_write_file`, `design_run_command`, …).
3. After changing `package.json` or adding deps → `design_run_command` with `npm install`.
4. Tell the user to **Restart preview** (or rely on HMR) and verify in the **Browser** panel.

## Templates

- **dashboard** → prefer `data/dashboards/main.json` + `@luckable/dashboard-kit` (see `ecommerce-dashboard` skill).
- **blank / website** → edit React pages under `src/` (Recharts or template stack as appropriate).
