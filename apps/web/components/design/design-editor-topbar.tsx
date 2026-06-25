"use client";

import Link from "@/components/routing/app-link";
import { IconRefresh } from "@tabler/icons-react";
import { Button } from "@kandev/ui/button";
import { Label } from "@kandev/ui/label";
import { Switch } from "@kandev/ui/switch";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@kandev/ui/breadcrumb";
import { OfficeTopbarPortal } from "@/app/office/components/office-topbar-portal";
import { useDesignProjectAdapter } from "@/hooks/domains/design/use-design-project-adapter";
import type { DesignProject } from "@/lib/design/design-api";
import { cn } from "@/lib/utils";
import { useCallback, useState } from "react";

type DesignEditorTopbarProps = {
  project: DesignProject | null;
  workspaceId: string;
  advanced: boolean;
  onToggleAdvanced?: () => void;
  showAdvancedToggle?: boolean;
};

/** Injects design editor chrome into the shared Office topbar slot. */
export function DesignEditorTopbar({
  project,
  workspaceId,
  advanced,
  onToggleAdvanced,
  showAdvancedToggle = true,
}: DesignEditorTopbarProps) {
  const { restartPreview, preview } = useDesignProjectAdapter();
  const [restarting, setRestarting] = useState(false);

  const projectsHref = workspaceId
    ? `/design?workspaceId=${encodeURIComponent(workspaceId)}`
    : "/design";

  const handleRestart = useCallback(async () => {
    setRestarting(true);
    try {
      await restartPreview();
    } finally {
      setRestarting(false);
    }
  }, [restartPreview]);

  return (
    <OfficeTopbarPortal>
      <Breadcrumb>
        <BreadcrumbList className="text-sm">
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href={projectsHref}>Design</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{project?.name ?? "Project"}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <span className="flex-1" />
      {project?.status ? (
        <span
          className="hidden text-xs text-muted-foreground sm:inline"
          title={preview.message ?? undefined}
        >
          {project.status}
          {preview.message ? ` — ${preview.message}` : null}
        </span>
      ) : null}
      {project?.task_id ? (
        <Link
          href={`/t/${project.task_id}`}
          className="cursor-pointer whitespace-nowrap text-xs text-muted-foreground underline-offset-2 hover:underline"
          data-testid="design-task-cross-link"
        >
          Open in advanced view
        </Link>
      ) : null}
      {showAdvancedToggle && onToggleAdvanced ? (
        <div className="flex items-center gap-2">
          <Label
            htmlFor="design-advanced-toggle"
            className="cursor-pointer text-xs text-muted-foreground"
          >
            Advanced
          </Label>
          <Switch
            id="design-advanced-toggle"
            checked={advanced}
            onCheckedChange={() => onToggleAdvanced()}
          />
        </div>
      ) : null}
      <Button
        size="sm"
        variant="outline"
        className="h-7 cursor-pointer gap-1 text-xs"
        disabled={restarting}
        onClick={() => void handleRestart()}
      >
        <IconRefresh className={cn("h-3.5 w-3.5", restarting && "animate-spin")} />
        {restarting ? "Restarting…" : "Restart preview"}
      </Button>
    </OfficeTopbarPortal>
  );
}

/** Build design project editor URL with optional advanced mode. */
export function designProjectEditorHref(
  projectId: string,
  workspaceId: string,
  mode?: "simple" | "advanced",
): string {
  const base = `/design/projects/${encodeURIComponent(projectId)}?workspaceId=${encodeURIComponent(workspaceId)}`;
  return mode === "advanced" ? `${base}&mode=advanced` : base;
}
