"use client";

import { useCallback, useEffect } from "react";
import { DockviewReact, type DockviewReadyEvent } from "dockview-react";
import { themeKandev } from "@/lib/layout/dockview-theme";
import { PanelPortalHost } from "@/lib/layout/panel-portal-host";
import { panelPortalManager } from "@/lib/layout/panel-portal-manager";
import { useDockviewStore } from "@/lib/state/dockview-store";
import { applyLayout } from "@/lib/state/layout-manager";
import {
  designAdvancedRightTopPanels,
  designDockPanels,
  designSimpleTabOrder,
} from "@/lib/design/design-panel-registry";
import {
  CENTER_GROUP,
  RIGHT_BOTTOM_GROUP,
  RIGHT_TOP_GROUP,
  panel,
} from "@/lib/state/layout-manager/constants";
import type { LayoutState } from "@/lib/state/layout-manager/types";
import { setupGroupTracking, setupPortalCleanup } from "@/components/task/dockview-layout-setup";
import {
  designDockviewComponents,
  dockviewTabComponents,
  ContextMenuTab,
} from "@/components/task/dockview-shared";
import { LeftHeaderActions, RightHeaderActions } from "@/components/task/dockview-header-actions";
import { DockviewWatermark } from "@/components/task/dockview-watermark";
import { VcsDialogsProvider } from "@/components/vcs/vcs-dialogs";
import { renderDesignPanel } from "@/components/design/design-render-panel";
import { useDesignProjectAdapter } from "@/hooks/domains/design/use-design-project-adapter";
import { useDesignAutoPrompt } from "@/hooks/domains/design/use-design-auto-prompt";
import { useTaskChatSession } from "@/hooks/use-task-chat-session";
import { useAppStore, useAppStoreApi } from "@/components/state-provider";
import { ensureTaskSession } from "@/lib/services/session-launch-service";

export type DesignDockviewVariant = "simple" | "advanced";

function designSimpleLayout(projectKind?: string): LayoutState {
  return {
    columns: [
      {
        id: "center",
        groups: [{ id: CENTER_GROUP, panels: [panel("chat")] }],
      },
      {
        id: "right",
        pinned: true,
        width: 400,
        groups: [
          {
            id: RIGHT_TOP_GROUP,
            panels: designDockPanels(designSimpleTabOrder(projectKind)),
          },
        ],
      },
    ],
  };
}

function designAdvancedLayout(projectKind?: string): LayoutState {
  return {
    columns: [
      {
        id: "center",
        groups: [{ id: CENTER_GROUP, panels: [panel("chat")] }],
      },
      {
        id: "right",
        pinned: true,
        width: 400,
        groups: [
          {
            id: RIGHT_TOP_GROUP,
            panels: designAdvancedRightTopPanels(projectKind),
          },
          {
            id: RIGHT_BOTTOM_GROUP,
            panels: [panel("terminal-default"), panel("vscode")],
          },
        ],
      },
    ],
  };
}

function resolveDesignLayout(variant: DesignDockviewVariant, projectKind?: string): LayoutState {
  return variant === "simple" ? designSimpleLayout(projectKind) : designAdvancedLayout(projectKind);
}

type DesignDockviewLayoutProps = {
  taskId: string;
  sessionId: string | null;
  projectId?: string;
  projectKind?: string;
  variant?: DesignDockviewVariant;
};

export function DesignDockviewLayout({
  taskId,
  sessionId,
  projectId,
  projectKind,
  variant = "advanced",
}: DesignDockviewLayoutProps) {
  const setApi = useDockviewStore((s) => s.setApi);
  const appStore = useAppStoreApi();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  const setActiveTask = useAppStore((s) => s.setActiveTask);
  const setAgentctlStatus = useAppStore((s) => s.setSessionAgentctlStatus);
  const setTaskSession = useAppStore((s) => s.setTaskSession);
  const { refreshFiles } = useDesignProjectAdapter();
  const { isTaskSessionWorking } = useTaskChatSession(taskId || null);

  useDesignAutoPrompt(taskId, sessionId, projectId ?? "");

  useEffect(() => {
    if (taskId && sessionId) setActiveSession(taskId, sessionId);
    else if (taskId) setActiveTask(taskId);
  }, [taskId, sessionId, setActiveSession, setActiveTask]);

  useEffect(() => {
    if (!taskId) return;
    ensureTaskSession(taskId, { ensureExecution: true })
      .then((resp) => {
        if (resp.session_id) {
          setAgentctlStatus(resp.session_id, {
            status: "ready",
            updatedAt: new Date().toISOString(),
          });
          if (resp.workspace_path) {
            const existing = appStore.getState().taskSessions.items[resp.session_id];
            if (existing && !existing.worktree_path) {
              setTaskSession({ ...existing, worktree_path: resp.workspace_path });
            }
          }
        }
      })
      .catch(() => {});
  }, [taskId, setAgentctlStatus, setTaskSession, appStore]);

  useEffect(() => () => panelPortalManager.releaseAll(), []);

  useEffect(() => {
    if (!isTaskSessionWorking) return;
    const timer = setInterval(() => void refreshFiles(), 5000);
    return () => clearInterval(timer);
  }, [isTaskSessionWorking, refreshFiles]);

  const onReady = useCallback(
    (event: DockviewReadyEvent) => {
      const api = event.api;
      setApi(api);
      const pinnedWidths = new Map<string, number>();
      const ids = applyLayout(api, resolveDesignLayout(variant, projectKind), pinnedWidths);
      useDockviewStore.setState({
        ...ids,
        currentLayoutEnvId: null,
        sidebarVisible: false,
        rightPanelsVisible: true,
        pinnedWidths,
      });
      setupGroupTracking(api);
      setupPortalCleanup(api, appStore);
    },
    [setApi, appStore, projectKind, variant],
  );

  return (
    <VcsDialogsProvider sessionId={sessionId}>
      <div className="min-h-0 flex-1">
        <DockviewReact
          theme={themeKandev}
          components={designDockviewComponents}
          tabComponents={dockviewTabComponents}
          defaultTabComponent={ContextMenuTab}
          leftHeaderActionsComponent={LeftHeaderActions}
          rightHeaderActionsComponent={RightHeaderActions}
          watermarkComponent={DockviewWatermark}
          onReady={onReady}
          defaultRenderer="always"
          className="h-full"
        />
        <PanelPortalHost renderPanel={renderDesignPanel} />
      </div>
    </VcsDialogsProvider>
  );
}
