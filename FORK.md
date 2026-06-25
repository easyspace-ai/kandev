# FORK.md — Design workspace lineage

This document records how the **Design workspace** feature relates to upstream Kandev and prior explorations (including luckable-ui / dockview prototypes).

## Kandev native integration

Design is implemented **inside Kandev** (`apps/backend/internal/design/`, `apps/web/app/design/`, `apps/web/components/design/`):

- **No `@luckable/ui`** — all UI uses `@kandev/ui` (shadcn wrappers in `apps/packages/ui`).
- **No dockview** — the project editor uses `ResizablePanelGroup` + `Tabs`, consistent with the post-dockview SPA sidebar architecture.
- **Workspace typing** follows the Office pattern: `design_workflow_id` on `workspaces`, dedicated cookies, footer shortcut, and `/design/*` SPA routes.

## Phase 0 scope

Phase 0 is **integration only**: flags, routing, sidebar, setup stub, editor layout skeleton, and typed API client. Functional panels (files, preview, chat) land in later phases per `docs/specs/design/integration/spec.md`.

## Branch

Frontend Phase 0 for Design is developed on the **`custom`** branch in this fork/worktree.

## When porting from external prototypes

If reviving UI from a luckable or dockview-based spike:

1. Replace dockview panels with `@kandev/ui` resizable + tabs (see `components/design/design-editor-layout.tsx`).
2. Route all data through Zustand hydration — no direct fetch in leaf components (`apps/web/AGENTS.md`).
3. Gate surfaces with `useFeature("design")` and `useInDesign()` the same way Office uses `office` / `useInOffice()`.
