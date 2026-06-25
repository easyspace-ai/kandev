---
name: component-spec
description: Component naming, props, and styling conventions for design projects
kandev:
  system: true
  version: "1.0.0"
  default_for_roles: [designer, builder]
---

# Component spec

Use this skill when creating or refactoring UI components in design workspace projects.

## Naming

- PascalCase for React/Vue/Svelte components (`HeroSection`, `FeatureCard`).
- One component per file; file name matches default export.
- Co-locate styles only when the template uses CSS modules or scoped styles.

## Props and state

- Prefer explicit props over sprawling `className` strings; use `variant` / `size` enums when the template supports them.
- Lift state only when multiple siblings need it; otherwise keep state local.
- Document non-obvious props in a short JSDoc or comment at the export.

## Styling

- Reuse template tokens (CSS variables, Tailwind config, or theme file).
- Do not introduce a second color palette unless the user asks.
- Prefer composition (`children`, slots) over duplicating markup.

## Accessibility

- Semantic HTML (`button` vs `div`, heading order, `alt` on images).
- Focus styles visible; labels on form controls.
- Icon-only buttons need `aria-label`.

## Design tools

- Use `design_read_file` / `design_write_file` / `design_list_files` / `design_run_command` MCP tools (ModeDesign) for project files.
- Pi ACP reads bundled skills from `.pi/agent/skills/` (also mirrored under `.agents/skills/`).
- Run `design_run_command` for `npm install` / `build` after dependency changes; verify Browser preview after UI edits.
