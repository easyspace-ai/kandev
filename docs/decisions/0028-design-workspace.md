# Design workspace (agent-first)

## Status

accepted

## Context

Kandev needs a third workspace kind for website design projects. Luckable provides preview, files, and data runtime; Kandev provides tasks, agents, MCP, and workflows. Design tasks execute in a project directory (`workspace_path` metadata) rather than a git worktree.

## Decision

1. **Workspace discrimination** — `workspaces.design_workflow_id` points at an embedded `design-default` workflow (Plan → Build → Preview Review → Publish).
2. **Agent-first** — Design project tasks use the Kandev task/session stack. Luckable chat is not the primary path.
3. **MCP mode `design`** — Design workflow tasks register design file/data tools plus plan, interaction, related-tasks, and step-complete tools. Workspace-configured MCP servers inherit through the selected agent profile (`resolveMcpServers`) and project-local MCP materialization when the CLI uses project config (Pi/Cursor).
4. **Skills** — Bundled design skills materialize under `<kandev-home>/design-skills` at setup and copy into each project’s `.agents/skills`, `.pi/agent/skills`, and `.whale/skills` on scaffold.
5. **Default agent** — Bundled Whale (`whale-acp`) is the priority default CLI; see ADR 0029. Design Builder profile and design agent roster seed on onboarding.
6. **Setup wizard** — `/design/setup?mode=new` mirrors Office setup: workspace name, default agent profile, executor; stamps `design_workflow_id` and workspace defaults.

## Consequences

- Design customization stays in `internal/design/`, `app/design/`, and `lib/design/` without forking Kanban dockview.
- Office multi-agent review/approval quorum is not replicated; review is a single-agent preview gate with optional manual moves.
- PPT and additional panels remain extension points (Phase 5).

## Alternatives considered

- **Luckable-native chat** — rejected; duplicates Kandev agent infrastructure.
- **Kanban `PANEL_REGISTRY` for Data** — rejected; Design uses an independent panel registry.
