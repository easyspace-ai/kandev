"use client";

import { useCallback, useEffect, useState } from "react";
import { IconLoader2, IconPalette } from "@tabler/icons-react";
import { useAppStore } from "@/components/state-provider";
import { DesignCreateProjectForm } from "@/components/design/design-create-project-form";
import { DesignProjectCard } from "@/components/design/design-project-card";
import { listDesignProjects, type DesignProject } from "@/lib/design/design-api";

function DesignProjectList({
  loading,
  error,
  projects,
  workspaceId,
}: {
  loading: boolean;
  error: string | null;
  projects: DesignProject[];
  workspaceId: string;
}) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <IconLoader2 className="h-4 w-4 animate-spin" />
        Loading projects…
      </div>
    );
  }

  if (error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }

  if (projects.length === 0) {
    return <p className="text-sm text-muted-foreground">No projects yet. Create one above.</p>;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {projects.map((project) => (
        <DesignProjectCard key={project.id} project={project} workspaceId={workspaceId} />
      ))}
    </div>
  );
}

export function DesignPageClient() {
  const workspaceId = useAppStore((s) => s.workspaces.activeId);
  const [projects, setProjects] = useState<DesignProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    if (!workspaceId) {
      setProjects([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await listDesignProjects(workspaceId, { cache: "no-store" });
      setProjects(response.projects ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load projects");
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <div className="flex items-center gap-3">
        <IconPalette className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Design projects</h1>
          <p className="text-sm text-muted-foreground">
            Create website projects from templates with agent-assisted editing and live preview.
          </p>
        </div>
      </div>

      {!workspaceId ? (
        <p className="text-sm text-muted-foreground">
          Select or create a Design workspace to manage projects.
        </p>
      ) : (
        <>
          <DesignCreateProjectForm
            workspaceId={workspaceId}
            onCreated={() => void loadProjects()}
          />

          <section className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground">Recent projects</h2>
            <DesignProjectList
              loading={loading}
              error={error}
              projects={projects}
              workspaceId={workspaceId}
            />
          </section>
        </>
      )}
    </div>
  );
}
