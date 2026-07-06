# Whale as default Design agent

## Status

accepted

## Context

Design workspaces need a bundled, project-local agent runtime that does not depend on users installing Pi, Cursor, or other external CLIs. Whale ships as `whale-acp` in the desktop runtime bundle and reads project config from `{project}/.whale` via `WHALE_HOME`.

## Decision

1. **Registry** — Register `whale-acp` in the agent registry with `DisplayOrder` 1 and prefer it in `GetDefault()` when enabled.
2. **MCP materialization** — Add `mcpconfig.WhaleStrategy` writing `{workspace}/.whale/mcp.json` (merge semantics like Pi/Cursor).
3. **Design Builder profile** — Onboarding seeds a global `Design Builder` profile backed by Whale (not Pi).
4. **Skills** — Scaffold copies bundled skills to `.agents/skills`, `.pi/agent/skills`, and `.whale/skills`.
5. **Release** — `prepare-desktop-runtime.sh` copies optional `whale` + `whale-acp` from `dist/kandev/bin` or sibling `Whale/bin`; `WHALE_REF` defaults to `kandev-integration`.

Users may still select Pi, Cursor, or other agents via agent profiles; Whale is the **priority default**, not a lock-in.

## Consequences

- Desktop releases must include a working `whale-acp` binary built from the Whale fork (`kandev-integration` branch) before Design tasks can run end-to-end.
- Phase 1 whale-acp protocol work remains in the Whale repository; Kandev only hosts the adapter and packaging hooks.

## Alternatives considered

- **Pi as default** — rejected for bundled desktop UX; requires npm/npx round-trip.
- **Global `~/.whale`** — rejected; ADR 0028 requires project-local deterministic config.
