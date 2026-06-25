"use client";

import { DesignAdvancedMode } from "@/components/design/design-advanced-mode";
import { DesignSimplePane } from "@/components/design/design-simple-pane";
import { DesignProjectAdapterProvider } from "@/hooks/domains/design/use-design-project-adapter";
import { TaskBody, type TaskBodyMode } from "@/components/task/TaskBody";
import type { DesignProject } from "@/lib/design/design-api";

type DesignEditorLayoutProps = {
  projectId: string;
  workspaceId: string;
  project: DesignProject | null;
  mode: TaskBodyMode;
  onModeChange: (mode: TaskBodyMode) => void;
  onProjectRefresh?: () => void;
};

function DesignEditorBody({ workspaceId, project, mode, onModeChange }: DesignEditorLayoutProps) {
  const hasTask = Boolean(project?.task_id);
  const showAdvancedToggle = hasTask;

  const simpleSlot = (
    <DesignSimplePane
      project={project}
      workspaceId={workspaceId}
      onToggleAdvanced={showAdvancedToggle ? () => onModeChange("advanced") : undefined}
      showAdvancedToggle={showAdvancedToggle}
    />
  );

  const advancedSlot = hasTask ? (
    <DesignAdvancedMode
      project={project}
      workspaceId={workspaceId}
      onToggleSimple={() => onModeChange("simple")}
    />
  ) : (
    simpleSlot
  );

  return <TaskBody mode={mode} simpleSlot={simpleSlot} advancedSlot={advancedSlot} />;
}

export function DesignEditorLayout({
  projectId,
  workspaceId,
  project,
  mode,
  onModeChange,
  onProjectRefresh,
}: DesignEditorLayoutProps) {
  if (!workspaceId) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
        No design workspace selected.
      </div>
    );
  }

  return (
    <DesignProjectAdapterProvider
      projectId={projectId}
      workspaceId={workspaceId}
      project={project}
      onProjectRefresh={onProjectRefresh}
    >
      <div className="h-full min-h-0">
        <DesignEditorBody
          projectId={projectId}
          workspaceId={workspaceId}
          project={project}
          mode={mode}
          onModeChange={onModeChange}
        />
      </div>
    </DesignProjectAdapterProvider>
  );
}
