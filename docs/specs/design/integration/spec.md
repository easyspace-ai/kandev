# Design workspace integration

## Purpose

Add a third Kandev workspace kind — **Design** — alongside Kanban and Office. Design workspaces host website (and future PPT) projects with agent-driven editing, file preview, and data panels, while reusing Kandev Task/Session infrastructure.

Phases 0–4 cover feature gating, runtime migration, agent tools, data panels, workflow/skills/MCP setup, and the `/design/setup` onboarding wizard. Phase 5 (PPT) remains a future extension.

## Feature flag

- Backend: `features.design` / `KANDEV_FEATURES_DESIGN`
- Registry: `apps/backend/internal/runtimeflags/registry.go`
- Profiles: `profiles.yaml` (`dev`/`e2e` on, `prod` off)
- Frontend: `FeatureFlags.design`, `useFeature("design")`, `useInDesign()`

## Workspace model

- Column: `workspaces.design_workflow_id` → system workflow from embedded `design-default.yml`
- Discrimination (frontend): `office_workflow_id` → Office; `design_workflow_id` → Design; else Kanban
- Ensurers: `EnsureDesignDefaultWorkflow`, `EnsureDesignWorkflow`, `stampWorkspaceDesignWorkflow` in `task/repository/sqlite/defaults.go`

## HTTP API (Phase 0)

Prefix: `/api/v1/design/*`

- Project CRUD stubs (`internal/design/handlers`)
- Onboarding: `GET /onboarding-state`, `POST /onboarding/complete`
- Gated when `features.design=false` (DesignSvcs nil)

## Standalone / export (Phase 5 MVP)

Environment variables:

| Variable | Purpose |
|----------|---------|
| `LUCKABLE_DATA_DIR` | Overrides project `./data` for standalone binaries |
| `WHALE_HOME` | Project-local Whale config root (default `{project}/.whale`) |

CLI (via `kandev luckable serve|package`):

- `luckable serve` — static site from `src/dist` or `dist`, `/healthz`, optional routine tick goroutine; honors `LUCKABLE_DATA_DIR`
- `luckable package` — export bundle with `data/`, `dist/`, `.whale/`, `luckable.yaml`

Release: `scripts/release/prepare-desktop-runtime.sh` accepts `WHALE_REF` (default `kandev-integration`) and copies optional `whale` + `whale-acp` from `dist/kandev/bin` or sibling `Whale/bin`.

## Design agents API (Phase 3a)

- `GET /api/v1/design/workspaces/:wsId/agents` — list design-scoped agent profiles
- `GET/PATCH /api/v1/design/agents/:id` — read/update profile fields
- Onboarding seeds four built-in roles (`design_website`, `design_modular`, `design_dashboard`, `design_ppt`)

Frontend: `/design/agents`, chat toolbar agent selector, Context popover AGENTS section.

## Frontend routes

| Route | Purpose |
|-------|---------|
| `/design` | Project dashboard |
| `/design/setup?mode=new` | Create design workspace |
| `/design/projects/:id` | Editor (`DesignEditorLayout`) |
| `/design/projects/:id?mode=advanced` | Editor in advanced dockview mode |

SPA: `src/design-routes.tsx`, registered from `src/spa-routes.tsx`.

## Editor layout (Simple / Advanced)

Design project editor reuses the **Office UI shell** (`OfficeTopbar`, `OfficeTopbarPortal`, `TaskBody`, dockview workbench) with design panel adapters:

| Mode | URL default | Layout |
|------|-------------|--------|
| **Simple** | `/design/projects/:id` | Office dockview: left `TaskChatPanel` (via chat portal), right design tabs (Files \| Changes \| Browser \| Data) — same tab chrome as Office advanced |
| **Advanced** | `?mode=advanced` (also `?advanced`) | Full dockview workbench (+ Plan, Terminal, VS Code) via `DesignDockviewLayout` |

- Route shell: `design-routes.tsx` mounts shared `OfficeTopbar`; editor chrome (breadcrumb, Advanced toggle, Restart preview) portals via `DesignEditorTopbar` → `OfficeTopbarPortal`.
- Topbar **Advanced** switch toggles simple ↔ advanced on the design route (query param, same as Office).
- **Open in advanced view** cross-link opens the bound task in Kanban shell (`/t/:taskId`) when `project.task_id` is set.
- Design-specific panels inject the design API adapter through `renderDesignPanel`; advanced mode overrides `files`, `changes`, `browser`, and `data` — Kanban `PANEL_REGISTRY` is unchanged.
- **`DesignPanelRegistry`** (`lib/design/design-panel-registry.tsx`) drives simple/advanced dockview panel lists (including `data`).

## UI surfaces (Phase 0)

- Workspace picker: Design badge + “New design workspace”
- Sidebar footer: Design icon (`IconPalette`) when flag on
- Sidebar section: DESIGN → Projects link when `useInDesign()`

## Data API (Phase 3)

Prefix: `/api/v1/design/projects/:id/data/*` (requires `workspaceId` query param)

| Route | Method | Purpose |
|-------|--------|---------|
| `/data/schema` | GET | SQLite table/column introspection |
| `/data/query` | POST | Read-only SELECT (body: `{ sql }`) |
| `/data/migrations` | GET | Applied `_luckable_migrations` rows |

Frontend client: `apps/web/lib/design/data-client.ts`. UI: `DesignDataPanel` (Browse tables, SQL query, migrations list).

PlyDB federation remains optional behind a future feature flag; Phase 3 uses project-local SQLite only.

**Data plane (Phase 4):** Dashboard and website projects store panel data in `data/app.db` (SQLite), ingested via `data/jobs` pipelines and `data/routines` cron YAML. Agents use `design_data_*`, `design_run_job`, and `design_create_routine` MCP tools; preview reads through `/__luckable/data/query` with read-only guards. See [data-plane spec](data-plane/spec.md) for the full ingestion → storage → dashboard layer model and phased roadmap (4a–4d).

## Phase 5 extension stubs (PPT — future)

Phase 5 adds **extension points only**; no PPT editor, export pipeline, or templates UI yet.

### Project kind

`design_projects.kind` distinguishes project type:

| Value | Meaning |
|-------|---------|
| `website` | Default — Vite website scaffold (Phase 1–4) |
| `ppt` | Reserved for slide/PPT projects (Phase 5+) |

- SQLite migration: `design_projects.kind` (`ALTER TABLE … ADD COLUMN`, default `website`) in `internal/design/repository/sqlite/base.go`
- Go model: `internal/design/models/project.go` (`ProjectKindWebsite`, `ProjectKindPPT`)
- API/frontend: `DesignProject.kind` on create and list responses

### Panel registry (PPT tabs)

`DesignPanelRegistry` (`lib/design/design-panel-registry.tsx`) registers future tabs:

| Panel id | Label | When visible |
|----------|-------|--------------|
| `slides` | Slides | `DESIGN_PPT_PANELS_ENABLED && kind=ppt` |
| `ppt` | PPT | same |

- Flag: `DESIGN_PPT_PANELS_ENABLED` (currently `false`; wire to runtime `features.designPpt` when UI ships)
- Helpers: `designSimpleTabOrder(projectKind)`, `designAdvancedRightTopPanels(projectKind)`
- Stub UI: `DesignPPTPanelStub` — placeholder panel body until real editor lands
- Backend mirror: `internal/design/templates/ppt_registry.go` (`PPTRegistry`, `RegisterPPTTemplate`)

### Agent tool stub: `design_export_ppt`

Registered for Design tasks but **not implemented**:

| Layer | Location |
|-------|----------|
| Tool name | `internal/design/tools/tools.go` |
| Handler | `Executor.ExportPPT` → `{ success: false, error: "…not implemented yet (Phase 5)" }` |
| MCP | `internal/mcp/server/design_handlers.go` |
| WS action | `mcp.design_export_ppt` (`pkg/websocket/actions.go`) |

Agents may discover the tool; calls fail fast with a clear stub message until export is built.

## Phase 4 — Workflow, skills, MCP, setup (completed)

### Workflow template

Embedded `apps/backend/config/workflows/design-default.yml`:

| Step | Purpose |
|------|---------|
| Plan | `enable_plan_mode` on enter |
| Build | `auto_start_agent`; `on_turn_complete` → Review |
| Preview Review | Manual review; `on_turn_complete` → Publish |
| Publish | Terminal custom stage |

Ensured via `EnsureDesignWorkflow` / `stampWorkspaceDesignWorkflow` in `task/repository/sqlite/defaults.go`.

### Design skills

- Bundled skills: `website-layout`, `component-spec` under `internal/design/skills/bundled/`.
- On onboarding complete: `skills.MaterializeHome(<kandev-home>/design-skills)`.
- On project scaffold: `skills.CopyToProject` → `<project>/.agents/skills/`.

### MCP inheritance

- Design tasks use `McpModeDesign` (orchestrator `isDesignTask`).
- Workspace MCP servers from the default agent profile load via `resolveMcpServers`.
- Project path is `task.metadata.workspace_path` for session workspace and project-local MCP (Pi/Cursor).
- Design MCP includes `list_related_tasks_kandev` for lightweight multi-task coordination.

### Setup wizard

Route: `/design/setup` and `/design/setup?mode=new`.

Three-step wizard (workspace → agent profile/executor → review) with completion screen.

API: `POST /api/v1/design/onboarding/complete` accepts `workspace_name`, `agent_profile_id`, `executor_preference`.

ADR: [0028-design-workspace.md](../../decisions/0028-design-workspace.md).

## Dashboard data plane (dashboard-kit)

Dashboard template projects use a real SQLite database at `{project}/data/app.db` (not inline `VALUES` queries). On scaffold and dev-server start, `projectdata.EnsureProjectData` creates `data/migrations/`, applies pending SQL migrations, and seeds `sales_metrics`, `daily_stats`, and `orders` tables. Panel specs in `data/dashboards/main.json` query these tables; agents can mutate data via `design_data_migrate`, the Data panel, or MCP. Scheduled refresh pipelines use `data/jobs/*.yaml` plus `data/routines/*.yaml` (creatable from chat via `design_create_routine`).

## Phase 6 (whale-acp integration)

Completed in this phase:

- **@agent mentions** — chat input resolves design agents; injects `custom_prompt` on send (mirrors prompt mentions)
- **Design agent selector** — updates task `assignee_agent_profile_id` / `metadata.agent_profile_id`; optional session switch via kanban session launch
- **Routine scheduling** — background cron tick per ready design project (`data/routines/*.yaml` → executor)
- **luckable serve/package** — minimal MVP static server and export bundle
- **whale-acp session/load** — Whale bridge resumes via `select_session` + `session_hydrated` (Whale-native session IDs only)

## Deferred (Phase 6+)

| Item | Scope |
|------|--------|
| UI workflow step in topbar/chat | Surface current design-default workflow step name in editor topbar or task chat (follow Office step badge patterns); skipped as >2h quick win |
| PlyDB federation | Cross-project data sync (explicitly deferred in spec) |
| ACP `session/resume` | Kandev bridge reconnect path (distinct from Whale `session/load`) |

## Deferred (Phase 5 full)

| Phase | Scope |
|-------|--------|
| 5 (full) | PPT templates, slide editor panels, `design_export_ppt` implementation |

## Fork maintenance

See [FORK.md](../../../FORK.md) for custom-branch touchpoints vs upstream Kandev.
