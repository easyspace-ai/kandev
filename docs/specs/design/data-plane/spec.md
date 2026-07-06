---
status: building
created: 2026-06-26
owner: design-team
---

# Design data plane

## Why

Design workspace projects (especially dashboard-kit) need a **maintainable, portable data layer** — not inline SQL literals or empty SQLite files. Users and agents must ingest, query, and refresh project data through the Data panel, scheduled jobs, MCP tools, and AI chat, with the same behavior in Kandev-hosted preview and standalone `luckable serve` exports.

Today the ingestion skeleton exists (`data/jobs`, `data/routines`, read-only query API) but dashboard scaffolds still seed inline `VALUES` queries, several write paths are stubs, and agents cannot create cron routines from chat. This spec defines the target architecture and phased delivery.

## What

### Layer model

```mermaid
flowchart LR
  subgraph sources [Sources]
    API[External REST APIs]
    Files[CSV / JSON uploads]
    WS[WebSocket push]
    Crawl[Web crawlers]
    Hook[Webhooks]
  end

  subgraph ingestion [Ingestion — data/jobs]
    Jobs[Job executor]
    Routines[Cron routines]
    RT[Real-time hub]
  end

  subgraph storage [Storage]
    SQLite[(data/app.db)]
    PlyDB[data/plydb.json]
    Semantic[data/semantic/]
    DashJSON[data/dashboards/main.json]
  end

  subgraph consume [Consumption]
    Preview["@luckable/data preview"]
    Panel[Data panel UI]
    MCP[design_* MCP tools]
    Kit["dashboard-kit panels"]
  end

  API --> Jobs
  Files --> Jobs
  Hook --> Jobs
  WS --> RT
  Crawl --> Jobs
  Jobs --> SQLite
  Jobs --> PlyDB
  Jobs --> Semantic
  Routines --> Jobs
  RT --> SQLite
  SQLite --> Preview
  SQLite --> Panel
  SQLite --> MCP
  DashJSON --> Kit
  Kit --> Preview
```

| Layer | Responsibility | Canonical paths |
|-------|----------------|-----------------|
| **Sources** | External systems that produce raw or semi-structured data | N/A (configured in job YAML / future Sources panel) |
| **Ingestion** | Deterministic pipelines without agent involvement | `data/jobs/*.yaml`, `data/routines/*.yaml` |
| **Storage** | Durable project-local state | `data/app.db`, `data/plydb.json`, `data/semantic/`, `data/migrations/` |
| **Semantic / dashboard** | Panel specs and optional federated catalog | `data/dashboards/main.json` → `@luckable/dashboard-kit` |
| **Consumption** | Read paths (preview, UI, agents) | `/__luckable/data/*`, `/api/v1/design/projects/:id/data/*`, MCP |

### Project data layout

Per `internal/design/projectdata/layout.go`:

```
data/
├── app.db                 # SQLite — transactional store (gitignored)
├── plydb.json             # Optional semantic federation catalog
├── .gitignore             # app.db, *.duckdb
├── migrations/            # Versioned DDL + seed SQL (applied via ledger)
├── jobs/                  # YAML job pipelines
├── routines/              # YAML cron → job_id bindings
├── dashboards/            # main.json dashboard specs
├── semantic/
│   ├── models.json
│   └── transforms/*.sql
└── files/                 # Uploaded CSV/JSON blobs (future file_import)
```

Migration ledger table: `_luckable_migrations (migration_id, sql_hash, applied_at)` — created by `datastore.initMeta`.

### Job step types

| Step type | MVP (Phase 4a) | Full (Phase 4b–4d) | Config sketch |
|-----------|----------------|---------------------|---------------|
| `http_fetch` | GET → file or memory | + auth headers, POST body, retry | `{ url, output?, headers?, secret_ref? }` |
| `file_import` | — | CSV/JSON → table via `sql_upsert` | `{ path, format, table, mapping }` |
| `sql_upsert` | — | INSERT OR REPLACE from prior step | `{ sql, params_from? }` |
| `plydb_upsert` | Merge document into `plydb.json` | Same | `{ document }` |
| `sql_migration` | Apply named migration file | Same | `{ migration_id }` |
| `transform` | Run semantic SQL file | + dependency graph | `{ model_id }` |
| `crawler` | Stub only | Headless fetch + extract rules | `{ url, selectors }` |

Executor: `internal/design/jobs/executor.go`. Unsupported steps fail fast; stubs return nil until implemented.

Example job (`data/jobs/sync-orders.yaml`):

```yaml
id: sync-orders
description: Pull latest orders from external API
steps:
  - type: http_fetch
    config:
      url: https://api.example.com/orders
      output: data/files/orders.json
  - type: file_import
    config:
      path: data/files/orders.json
      format: json
      table: orders
```

### Routines vs real-time

| Mode | Trigger | Runner | Persistence |
|------|---------|--------|-------------|
| **Routine (cron)** | `data/routines/*.yaml` five-field cron | Kandev `BackgroundRunner` (1 min tick) or `luckable serve` goroutine (60 s) | YAML on disk |
| **Manual / API** | Data panel Run, `POST .../jobs/:id/run`, MCP `design_run_job` | Same executor | — |
| **Webhook** | `POST /api/webhook/:name` (fullstack template stub) | Job referenced by webhook config (4c) | — |
| **WebSocket push** | External hub → project backend (4d) | In-process subscriber writes SQLite | Event log table optional |

Routine YAML:

```yaml
id: hourly-sync
cron: "0 * * * *"
job_id: sync-orders
enable: true
```

Cron evaluator: `internal/design/jobs/cron.go` (five-field, minute granularity).

**Kandev-hosted:** `init_design.go` starts `jobs.BackgroundRunner` listing runnable project paths from design repo.

**Standalone:** `standalone.RunServe` runs `routineTickLoop` with `jobs.NewScheduler(projectRoot)`.

### MCP tools (agents)

| Tool | Status | Purpose |
|------|--------|---------|
| `design_data_schema` | shipped | Introspect `app.db` tables |
| `design_data_query` | shipped | Read-only SELECT |
| `design_data_migrate` | shipped | Apply DDL migration by id |
| `design_list_jobs` | shipped | List `data/jobs` |
| `design_run_job` | shipped | Execute job pipeline |
| `design_create_routine` | **4a** | Write/update `data/routines/<id>.yaml` |
| `design_import_file` | **4b** | Upload + import CSV/JSON into table |

Agents create scheduled work by chaining: `design_data_migrate` → `design_write_file` (job YAML) → `design_create_routine`.

Prompt surface: `apps/backend/config/prompts/design-context.md`.

### UI surfaces

| Surface | Route / component | Capabilities |
|---------|-------------------|--------------|
| **Browse** | `DesignDataPanel` → tables tab | Schema introspection, row preview |
| **SQL** | SQL tab | Read-only query (write via MCP migrate for now) |
| **Migrations** | Migrations tab | Applied `_luckable_migrations` list |
| **Jobs** | `DesignDataJobsTab` | List/run jobs, view routines (read-only until 4a UI) |
| **Sources** | Future panel (4c) | Configure API keys, webhook URLs, WS endpoints |

Frontend client: `apps/web/lib/design/data-client.ts`.

### Preview data path

1. Vite dev server injects `@luckable/data` token via `previewdata.MintToken`.
2. Browser calls Kandev `POST /__luckable/data/query` with Bearer token + `X-Luckable-Data-Api: 1`.
3. Handler opens `{projectPath}/data/app.db`, runs `datastore.RunQuery` (with `VALUES` rewrite for legacy panels).
4. Standalone fullstack binary mirrors the same routes against local `data/`.

### Standalone portability

| Command | Data | Scheduler |
|---------|------|-----------|
| `kandev luckable serve` | `LUCKABLE_DATA_DIR` or `./data` | 60 s routine tick |
| `kandev luckable package` | Bundles `data/`, `.whale/`, `luckable.yaml`, `dist/` | Consumer runs serve |
| Fullstack embedded backend | `-data-dir` flag | Job/webhook stubs → wire to executor in 4c |

Manifest: `luckable.yaml` (`internal/design/projectdata/manifest.go`).

### Security

| Concern | Rule |
|---------|------|
| Preview / public query | **Read-only** — only SELECT/WITH; row cap 1000; 30 s timeout (`datastore/query.go`) |
| Data panel (authenticated) | Same read-only for query tab; migrations via authenticated API / MCP only |
| Job HTTP fetch | No secret values in YAML — use `secret_ref` → Kandev secrets store (4b) |
| Webhook | HMAC or bearer validation on project backend (4c) |
| API keys | Stored in workspace secrets; injected at job run time |
| Standalone JWT | `LUCKABLE_JWT_SECRET` (fullstack template warns on default dev secret) |

### Dashboard template seed (4a requirement)

New dashboard projects MUST:

1. Create `data/app.db` with seed migration `001_dashboard_seed` (tables: `sales_amounts`, `daily_stats`, `orders`).
2. Write `data/migrations/001_dashboard_seed.sql` to disk for transparency.
3. Point `data/dashboards/main.json` panel queries at real tables (not inline `VALUES`).
4. Show non-empty tables in Data → Browse immediately after scaffold.

Existing projects: `projectdata.EnsureProjectData(projectPath)` on dev-server start (idempotent).

---

## Scenarios

### S1 — New dashboard project shows live data

**Given** a user creates a project from the dashboard template  
**When** the editor preview loads  
**Then** all KPI/chart panels render from `data/app.db` tables  
**And** Data → Browse lists `orders`, `daily_stats`, `sales_amounts`.

### S2 — Agent schedules an API pull

**Given** a design task with an empty `data/routines/`  
**When** the user asks the agent to refresh order data every hour  
**Then** the agent writes `data/jobs/sync-orders.yaml` and calls `design_create_routine`  
**And** the Jobs tab lists the routine with cron `0 * * * *`.

### S3 — Manual job run updates dashboard

**Given** a job that fetches JSON and upserts into `orders`  
**When** the user clicks Run in the Jobs tab  
**Then** `app.db` rows update and dashboard panels reflect new data on next refresh interval.

### S4 — Standalone export keeps data plane

**Given** a packaged project via `luckable package`  
**When** the consumer runs `luckable serve`  
**Then** static dashboard loads, `/__luckable/data/query` serves from bundled `data/app.db`, and cron routines tick locally.

### S5 — Migration idempotency

**Given** migration `001_dashboard_seed` already applied  
**When** `EnsureProjectData` runs again  
**Then** no duplicate tables or rows; ledger reports `already_applied`.

---

## Out of scope

- PlyDB cross-project federation (deferred in integration spec)
- PPT data plane (Phase 5)
- Visual Sources panel UI (4c — API only in 4b)
- Full crawler implementation (stub job step only in 4d)
- Write SQL in Data panel UI (agents use MCP migrate / future mutate API)

---

## Phased roadmap

### Phase 4a — Real DB seed + routine MCP (this week)

| Deliverable | Files |
|-------------|-------|
| Dashboard seed migration + table-backed `main.json` | `internal/design/projectdata/dashboard_seed.go`, `projectdata/ensure.go`, `scaffold/scaffold.go` |
| Idempotent seed for existing projects | `projectdata/EnsureProjectData`, `devserver/manager_start.go`, `handlers/data.go` |
| `design_create_routine` MCP + WS | `tools/routines.go`, `jobs/routines_write.go`, `mcp/server/design_handlers.go`, `mcp/handlers/design_handlers.go`, `pkg/websocket/actions.go` |
| Prompt update | `config/prompts/design-context.md` |
| Tests | `projectdata/dashboard_seed_test.go`, `jobs/routines_write_test.go` |

### Phase 4b — Import + sql steps

| Deliverable | Files |
|-------------|-------|
| `file_import` + `sql_upsert` executor steps | `jobs/executor.go`, `jobs/import_csv.go`, `jobs/import_json.go` |
| `design_import_file` MCP tool | `tools/import.go`, MCP handlers |
| Data panel file upload API | `handlers/data_import.go`, `design-data-panel.tsx` |
| Job secret refs | `jobs/secrets.go`, integration with `internal/secrets` |
| Sample sync job in dashboard scaffold | `scaffold/scaffold.go` → `data/jobs/sample-sync.yaml` |

### Phase 4c — Webhooks + standalone executor wiring

| Deliverable | Files |
|-------------|-------|
| Webhook → job router | `templates/design/fullstack/backend/main.go`, `jobs/webhook.go` |
| Standalone job runner HTTP | `standalone/cli.go`, `standalone/jobs_api.go` |
| Routine run history (optional SQLite log) | `datastore/run_log.go`, Jobs tab last-run from server |
| Sources API stub | `handlers/sources.go`, fullstack `/sources` |

### Phase 4d — Real-time + crawler stub

| Deliverable | Files |
|-------------|-------|
| WebSocket ingest hub (project-scoped) | `internal/design/ingest/ws_hub.go` |
| `crawler` job step stub | `jobs/executor.go`, `jobs/crawler_stub.go` |
| PlyDB semantic transform step | `jobs/transform.go`, wire `semantic/models.json` |
| Feature flag `features.designDataRealtime` | `runtimeflags/registry.go`, profiles.yaml |

---

## Related docs

- [Design integration spec](../integration/spec.md) — workspace feature, Phase 3 data API, luckable serve
- ADR [0028-design-workspace](../../decisions/0028-design-workspace.md)
- Implementation plans: `docs/plans/design-data-plane/` (to be generated via `/plan`)

---

## Fork maintenance

See [FORK.md](../../../../FORK.md) for custom-branch touchpoints vs upstream Kandev.
