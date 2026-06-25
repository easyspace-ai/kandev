"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "@/lib/routing/client-router";
import { DesignEditorLayout } from "@/components/design/design-editor-layout";
import { designProjectEditorHref } from "@/components/design/design-editor-topbar";
import { resolveTaskBodyMode, type TaskBodyMode } from "@/components/task/TaskBody";
import { useAppStore } from "@/components/state-provider";
import { getDesignProject, type DesignProject } from "@/lib/design/design-api";

export default function DesignProjectEditorPage({ params }: { params: { id: string } }) {
  const projectId = params.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const storeWorkspaceId = useAppStore((s) => s.workspaces.activeId);
  const workspaceId = searchParams.get("workspaceId") ?? storeWorkspaceId ?? "";
  const [project, setProject] = useState<DesignProject | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshProject = useCallback(() => {
    if (!workspaceId || !projectId) return;
    void getDesignProject(projectId, workspaceId, { cache: "no-store" })
      .then(setProject)
      .catch(() => undefined);
  }, [projectId, workspaceId]);

  const mode: TaskBodyMode = resolveTaskBodyMode(
    {
      simple: searchParams.has("simple") ? "" : undefined,
      advanced: searchParams.has("advanced") ? "" : undefined,
      mode: searchParams.get("mode") ?? undefined,
    },
    "simple",
  );

  const onModeChange = useCallback(
    (newMode: TaskBodyMode) => {
      if (!workspaceId) return;
      router.push(designProjectEditorHref(projectId, workspaceId, newMode));
    },
    [router, projectId, workspaceId],
  );

  useEffect(() => {
    if (!workspaceId || !projectId) return;
    let cancelled = false;
    void getDesignProject(projectId, workspaceId, { cache: "no-store" })
      .then((data) => {
        if (!cancelled) setProject(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load project");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, workspaceId]);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-destructive">
        {error}
      </div>
    );
  }

  return (
    <DesignEditorLayout
      projectId={projectId}
      workspaceId={workspaceId}
      project={project}
      mode={mode}
      onModeChange={onModeChange}
      onProjectRefresh={refreshProject}
    />
  );
}
