"use client";

import { memo } from "react";
import { IconRefresh } from "@tabler/icons-react";
import { Button } from "@kandev/ui/button";
import { BrowserPanel } from "@/components/task/browser-panel";
import { PanelBody, PanelRoot } from "@/components/task/panel-primitives";
import { useDesignProjectAdapter } from "@/hooks/domains/design/use-design-project-adapter";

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
  if (loading) {
    title = "Starting preview…";
  } else if (status === "creating") {
    title = "Scaffolding project…";
  }

  let detail = "Start or restart the Vite dev server to load the Browser preview.";
  if (message) {
    detail = message;
  } else if (status === "creating") {
    detail = "Files and dev server are still being prepared.";
  }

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

/** Design workspace browser panel — reuses Kandev BrowserPanel when preview is healthy. */
export const DesignBrowserPanel = memo(function DesignBrowserPanel() {
  const { previewUrl, projectId, preview } = useDesignProjectAdapter();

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

  return <BrowserPanel panelId={`design-browser-${projectId}`} params={{ url: previewUrl }} />;
});
