---
name: website-layout
description: Layout and responsive structure for design workspace website projects
kandev:
  system: true
  version: "1.0.0"
  default_for_roles: [designer, builder]
---

# Website layout

Use this skill when scaffolding or editing pages in a design workspace website project.

## Layout principles

- Prefer a single primary column with clear hierarchy: header, main content, optional sidebar, footer.
- Use CSS Grid or Flexbox from the template stack; avoid fixed pixel widths for main content.
- Mobile-first breakpoints: base styles for narrow viewports, then `sm` / `md` / `lg` enhancements.
- Keep section spacing consistent (use design tokens or a single spacing scale).

## Page structure

1. **Header** — logo, primary nav, optional CTA; sticky only when it improves UX.
2. **Hero** — one headline, one supporting line, one primary action.
3. **Sections** — each section one purpose; alternate background subtly for scanability.
4. **Footer** — links, legal, social; keep lightweight.

## Responsive rules

- Navigation collapses to a menu on small screens.
- Images use `max-width: 100%` and appropriate `object-fit`.
- Touch targets at least 44px on interactive controls.

## Agent workflow

- Read existing layout components before adding new wrappers.
- Match template conventions (`layout.tsx`, `App.tsx`, or equivalent).
- After structural changes, verify preview in the Browser panel.
