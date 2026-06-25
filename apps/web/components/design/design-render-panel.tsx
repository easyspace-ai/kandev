"use client";

import { renderPanel } from "@/components/task/dockview-shared";
import { DesignBrowserPanel } from "@/components/design/design-browser-panel";
import { DesignChangesPanel } from "@/components/design/design-changes-panel";
import { DesignDataPanel } from "@/components/design/design-data-panel";
import { DesignFilesPanel } from "@/components/design/design-files-panel";
import { DesignPPTPanelStub } from "@/components/design/design-ppt-panel-stub";

const COMPONENT_ALIASES: Record<string, string> = {
  "diff-files": "changes",
  "all-files": "files",
};

function resolveComponent(component: string): string {
  return COMPONENT_ALIASES[component] ?? component;
}

/** Design advanced workbench panel renderer — overrides files/browser with design adapters. */
export function renderDesignPanel(
  panelId: string,
  component: string,
  params: Record<string, unknown>,
) {
  const resolved = resolveComponent(component);
  if (resolved === "files") return <DesignFilesPanel />;
  if (resolved === "changes") return <DesignChangesPanel />;
  if (resolved === "browser") return <DesignBrowserPanel />;
  if (resolved === "data") return <DesignDataPanel />;
  if (resolved === "slides") return <DesignPPTPanelStub panelLabel="Slides" />;
  if (resolved === "ppt") return <DesignPPTPanelStub panelLabel="PPT" />;
  return renderPanel(panelId, component, params);
}
