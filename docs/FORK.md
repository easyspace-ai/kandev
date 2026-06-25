# Kandev fork customizations (custom branch)

This fork extends upstream Kandev with a **Design workspace**. Keep custom code isolated so upstream merges stay tractable.

## Custom packages (Design-only)

| Area | Path |
|------|------|
| Backend runtime | `apps/backend/internal/design/` |
| Backend wiring | `apps/backend/internal/backendapp/init_design.go`, design routes in `helpers.go` |
| Workflow template | `apps/backend/config/workflows/design-default.yml` |
| Frontend pages | `apps/web/app/design/` |
| Frontend shell | `apps/web/src/design-routes.tsx`, `components/design/` |
| API client | `apps/web/lib/design/design-api.ts` |
| Spec | `docs/specs/design/integration/spec.md` |

## Shared touchpoints (minimal diffs)

These upstream-adjacent files are extended, not forked wholesale:

- `features.design` flag: `runtimeflags/registry.go`, `profiles.yaml`, `FeaturesConfig`, frontend `FeatureFlags`
- Workspace column: `base_migrations.go`, `models.Workspace`, `dto.WorkspaceDTO`, `workspace.go` SELECT/INSERT
- Workflow defaults: `defaults.go` (`EnsureDesignWorkflow`, `templateIDDesignDefault`)
- SPA router: `src/spa-routes.tsx`
- Sidebar: workspace picker, footer, `app-sidebar-workspace-navigation.ts`, `useInDesign()`

## Do not modify for Design

- Kanban dockview `PANEL_REGISTRY` / layout manager
- Office core (`internal/office/` except shared workspace patterns)
- Unrelated i18n bundles unless adding Design-specific copy in a dedicated pass

## Upstream sync strategy

1. Feature-flag gate (`features.design=false` in prod) keeps upstream unaware until ready.
2. Prefer new files under `internal/design/` and `app/design/` over editing Kanban paths.
3. Document behavioral ADRs in `docs/decisions/` when Phase 1+ lands.
