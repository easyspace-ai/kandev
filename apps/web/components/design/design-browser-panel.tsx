"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconLoader2, IconRefresh } from "@tabler/icons-react";
import { Button } from "@kandev/ui/button";
import { PanelBody, PanelHeaderBar, PanelRoot } from "@/components/task/panel-primitives";
import { AnnotationsPanel } from "@/components/task/inspector/annotations-panel";
import { DesignPanelEditor } from "@/components/design/visual-edit/design-panel-editor";
import { DesignVisualEditPanel } from "@/components/design/visual-edit/design-visual-edit-panel";
import { DesignBrowserToolbar } from "@/components/design/design-browser-toolbar";
import { useDesignProjectAdapter } from "@/hooks/domains/design/use-design-project-adapter";
import { useVisualEdit } from "@/hooks/design/use-visual-edit";
import { useInspectMode } from "@/hooks/use-inspect-mode";
import type { DashboardSpec } from "@/lib/design/dashboard-types";
import { putDesignDashboard } from "@/lib/design/design-api";
import { parsePreviewOrigin } from "@/lib/design/preview-iframe-bridge";

function PreviewEmptyState({
  loading,
  status,
  message,
  onRetry,
}: {
  loading: boolean;
  status: string;
  message: string | null;
  onRetry: () => void;
}) {
  let title = "Preview not ready";
  if (loading) title = "Starting preview…";
  else if (status === "creating") title = "Scaffolding project…";
  let detail = "Start or restart the Vite dev server to load the Browser preview.";
  if (message) detail = message;
  else if (status === "creating") detail = "Files and dev server are still being prepared.";
  return (
    <PanelRoot>
      <PanelBody className="flex flex-col items-center justify-center gap-3 text-center text-muted-foreground">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="max-w-md text-xs">{detail}</p>
        <Button size="sm" variant="outline" className="cursor-pointer" onClick={onRetry}>
          <IconRefresh className="mr-2 h-4 w-4" />
          Restart preview
        </Button>
      </PanelBody>
    </PanelRoot>
  );
}

type BrowserMode = "browse" | "inspect" | "design" | "layout";

function useDashboardLayoutSaver(
  iframeRef: React.RefObject<HTMLIFrameElement | null>,
  projectId: string,
  workspaceId: string,
) {
  const layoutSaveTimerRef = useRef<number | null>(null);
  const saveDashboardLayout = useCallback(
    async (spec: DashboardSpec) => {
      try {
        await putDesignDashboard(projectId, workspaceId, "main", spec);
      } catch (err) {
        console.error("[Dashboard] layout save failed:", err);
      }
    },
    [projectId, workspaceId],
  );
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string; spec?: DashboardSpec };
      if (msg?.type !== "dashboard:layout-change" || !msg.spec) return;
      if (layoutSaveTimerRef.current) window.clearTimeout(layoutSaveTimerRef.current);
      layoutSaveTimerRef.current = window.setTimeout(() => {
        void saveDashboardLayout(msg.spec!);
      }, 500);
    };
    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
      if (layoutSaveTimerRef.current) window.clearTimeout(layoutSaveTimerRef.current);
    };
  }, [saveDashboardLayout]);
}

export const DesignBrowserPanel = memo(function DesignBrowserPanel() {
  const { previewUrl, projectId, workspaceId, project, preview } = useDesignProjectAdapter();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [iframeSrc, setIframeSrc] = useState(previewUrl);
  const [loading, setLoading] = useState(true);
  const [browserMode, setBrowserMode] = useState<BrowserMode>("browse");
  const previewOrigin = useMemo(() => parsePreviewOrigin(previewUrl), [previewUrl]);
  const supportsLayoutMode = project?.template === "dashboard" || project?.kind === "dashboard";
  const inspect = useInspectMode(iframeRef, { enabled: browserMode === "inspect", previewOrigin });
  const designMode = browserMode === "design";
  const layoutEditMode = browserMode === "layout";
  const refresh = useCallback(() => {
    setLoading(true);
    const next = previewUrl.includes("?")
      ? `${previewUrl}&t=${Date.now()}`
      : `${previewUrl}?t=${Date.now()}`;
    setIframeSrc(next);
  }, [previewUrl]);
  useEffect(() => {
    setIframeSrc(`${previewUrl}${previewUrl.includes("?") ? "&" : "?"}t=${Date.now()}`);
    setLoading(true);
  }, [previewUrl, projectId]);
  useDashboardLayoutSaver(iframeRef, projectId, workspaceId);
  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: "dashboard:set-edit-mode", enabled: layoutEditMode },
      "*",
    );
  }, [layoutEditMode, iframeSrc]);
  const visualEdit = useVisualEdit({
    iframeRef,
    projectId,
    workspaceId,
    previewUrl: iframeSrc,
    previewOrigin,
    active: designMode,
    onSaveComplete: refresh,
  });

  const setMode = useCallback(
    (mode: BrowserMode) => {
      if (mode === "layout" && !supportsLayoutMode) return;
      setBrowserMode((prev) => (prev === mode ? "browse" : mode));
    },
    [supportsLayoutMode],
  );

  const handleIframeLoad = useCallback(() => {
    setLoading(false);
    inspect.handleIframeLoad();
    if (layoutEditMode)
      iframeRef.current?.contentWindow?.postMessage(
        { type: "dashboard:set-edit-mode", enabled: true },
        "*",
      );
  }, [inspect, layoutEditMode]);

  if (!preview.ready) {
    return (
      <PreviewEmptyState
        loading={preview.loading}
        status={preview.status}
        message={preview.message}
        onRetry={() => void preview.ensurePreview()}
      />
    );
  }

  return (
    <DesignBrowserContent
      previewUrl={previewUrl}
      browserMode={browserMode}
      supportsLayoutMode={supportsLayoutMode}
      loading={loading}
      iframeSrc={iframeSrc}
      iframeRef={iframeRef}
      inspect={inspect}
      visualEdit={visualEdit}
      designMode={designMode}
      projectId={projectId}
      workspaceId={workspaceId}
      refresh={refresh}
      setMode={setMode}
      handleIframeLoad={handleIframeLoad}
    />
  );
});

function DesignBrowserContent({
  previewUrl,
  browserMode,
  supportsLayoutMode,
  loading,
  iframeSrc,
  iframeRef,
  inspect,
  visualEdit,
  designMode,
  projectId,
  workspaceId,
  refresh,
  setMode,
  handleIframeLoad,
}: {
  previewUrl: string;
  browserMode: BrowserMode;
  supportsLayoutMode: boolean;
  loading: boolean;
  iframeSrc: string;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  inspect: ReturnType<typeof useInspectMode>;
  visualEdit: ReturnType<typeof useVisualEdit>;
  designMode: boolean;
  projectId: string;
  workspaceId: string;
  refresh: () => void;
  setMode: (mode: BrowserMode) => void;
  handleIframeLoad: () => void;
}) {
  return (
    <PanelRoot>
      <PanelHeaderBar className="flex flex-wrap items-center gap-2">
        <DesignBrowserToolbar
          previewUrl={previewUrl}
          browserMode={browserMode}
          supportsLayoutMode={supportsLayoutMode}
          onRefresh={refresh}
          onSetMode={setMode}
          annotationCount={inspect.annotations.length}
        />
      </PanelHeaderBar>
      <AnnotationsPanel
        annotations={inspect.annotations}
        onRemove={inspect.handleRemoveAnnotation}
        onClear={inspect.handleClearAnnotations}
      />
      <PanelBody
        padding={false}
        scroll={false}
        className="relative flex min-h-0 flex-row bg-muted/30"
      >
        <div className="relative min-h-0 min-w-0 flex-1">
          {loading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/60">
              <IconLoader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
          <iframe
            ref={iframeRef}
            title="Design preview"
            src={iframeSrc}
            onLoad={handleIframeLoad}
            className="h-full w-full border-0 bg-background"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
          />
        </div>
        <DesignSidePanel
          designMode={designMode}
          visualEdit={visualEdit}
          projectId={projectId}
          workspaceId={workspaceId}
          refresh={refresh}
        />
      </PanelBody>
    </PanelRoot>
  );
}

function DesignSidePanel({
  designMode,
  visualEdit,
  projectId,
  workspaceId,
  refresh,
}: {
  designMode: boolean;
  visualEdit: ReturnType<typeof useVisualEdit>;
  projectId: string;
  workspaceId: string;
  refresh: () => void;
}) {
  if (!designMode) return null;
  if (visualEdit.selectedPanelId) {
    return (
      <div className="w-80 shrink-0">
        <DesignPanelEditor
          projectId={projectId}
          workspaceId={workspaceId}
          panelId={visualEdit.selectedPanelId}
          onClose={visualEdit.deselectElement}
          onSaved={refresh}
        />
      </div>
    );
  }
  return (
    <DesignVisualEditPanel
      selectedElement={visualEdit.selectedElement}
      bridgeReady={visualEdit.bridgeReady}
      sourceMappingStatus={visualEdit.sourceMappingStatus}
      sourceMappingError={visualEdit.sourceMappingError}
      hasPendingChanges={visualEdit.hasPendingChanges}
      isSaving={visualEdit.isSaving}
      onSelectParent={visualEdit.selectParent}
      onDeselect={visualEdit.deselectElement}
      onApplyLiveText={visualEdit.applyLiveText}
      onApplyLiveStyle={visualEdit.applyLiveStyle}
      onDiscard={visualEdit.discardChanges}
      onSave={() => void visualEdit.directSave()}
      onEnableSourceMapping={() => void visualEdit.enableSourceMapping()}
    />
  );
}
