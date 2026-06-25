"use client";

import type { ComponentType } from "react";
import { DesignBrowserPanel } from "@/components/design/design-browser-panel";
import { DesignChangesPanel } from "@/components/design/design-changes-panel";
import { DesignDataPanel } from "@/components/design/design-data-panel";
import { DesignFilesPanel } from "@/components/design/design-files-panel";
import { DesignPPTPanelStub } from "@/components/design/design-ppt-panel-stub";
import type { LayoutPanel } from "@/lib/state/layout-manager/types";

export type DesignCorePanelId = "files" | "changes" | "browser" | "data";
export type DesignPPTPanelId = "ppt" | "slides";
export type DesignPanelId = DesignCorePanelId | DesignPPTPanelId;

export const DESIGN_PROJECT_KIND = {
  website: "website",
  ppt: "ppt",
} as const;

export type DesignProjectKind = (typeof DESIGN_PROJECT_KIND)[keyof typeof DESIGN_PROJECT_KIND];

/** Phase 5 extension flag — wire to runtime `features.designPpt` when PPT UI ships. */
export const DESIGN_PPT_PANELS_ENABLED = false;

type DesignPanelDef = {
  id: DesignPanelId;
  label: string;
  component: ComponentType;
  /** Reserved PPT tabs are hidden until DESIGN_PPT_PANELS_ENABLED and kind=ppt. */
  pptOnly?: boolean;
};

const CORE_TAB_ORDER: DesignCorePanelId[] = ["files", "changes", "browser", "data"];
const PPT_TAB_ORDER: DesignPPTPanelId[] = ["slides", "ppt"];

export const DESIGN_PANELS: Record<DesignPanelId, DesignPanelDef> = {
  files: { id: "files", label: "Files", component: DesignFilesPanel },
  changes: { id: "changes", label: "Changes", component: DesignChangesPanel },
  browser: { id: "browser", label: "Browser", component: DesignBrowserPanel },
  data: { id: "data", label: "Data", component: DesignDataPanel },
  slides: {
    id: "slides",
    label: "Slides",
    component: () => <DesignPPTPanelStub panelLabel="Slides" />,
    pptOnly: true,
  },
  ppt: {
    id: "ppt",
    label: "PPT",
    component: () => <DesignPPTPanelStub panelLabel="PPT" />,
    pptOnly: true,
  },
};

/** Core tabs always shown in simple-mode editor. */
export const DESIGN_SIMPLE_TAB_ORDER: DesignCorePanelId[] = CORE_TAB_ORDER;

export function designPptPanelsVisible(projectKind?: string): boolean {
  return DESIGN_PPT_PANELS_ENABLED && projectKind === DESIGN_PROJECT_KIND.ppt;
}

/** Tab order for Design simple-mode editor; PPT tabs appended when flag + kind allow. */
export function designSimpleTabOrder(projectKind?: string): DesignPanelId[] {
  if (!designPptPanelsVisible(projectKind)) {
    return [...CORE_TAB_ORDER];
  }
  return [...CORE_TAB_ORDER, ...PPT_TAB_ORDER];
}

/** Dockview layout entries for design-specific right-side tabs. */
export function designDockPanels(panelIds: DesignPanelId[]): LayoutPanel[] {
  return panelIds.map((id) => ({
    id,
    component: id,
    title: DESIGN_PANELS[id].label,
  }));
}

/** Right-top dockview tabs in Design advanced mode (Kanban plan panel retained). */
export function designAdvancedRightTopPanels(projectKind?: string): LayoutPanel[] {
  return [
    ...designDockPanels(designSimpleTabOrder(projectKind)),
    { id: "plan", component: "plan", title: "Plan", tabComponent: "planTab" },
  ];
}

/** @deprecated Use designAdvancedRightTopPanels() for kind-aware panel lists. */
export const DESIGN_ADVANCED_RIGHT_TOP_PANELS: LayoutPanel[] = designAdvancedRightTopPanels();
