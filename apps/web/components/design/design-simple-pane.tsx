"use client";

import dynamic from "@/lib/routing/client-dynamic";
import { DesignEditorTopbar } from "@/components/design/design-editor-topbar";
import { useDesignTaskBinding } from "@/hooks/domains/design/use-design-task-binding";
import type { DesignProject } from "@/lib/design/design-api";

const DesignDockviewLayout = dynamic(
  () =>
    import("@/components/design/design-dockview-layout").then((m) => ({
      default: m.DesignDockviewLayout,
    })),
  { ssr: false },
);

type DesignSimplePaneProps = {
  project: DesignProject | null;
  workspaceId: string;
  onToggleAdvanced?: () => void;
  showAdvancedToggle?: boolean;
};

function DesignSimpleNoTaskState() {
  return (
    <div className="flex h-full min-h-0 items-center justify-center p-6 text-sm text-muted-foreground">
      No agent task linked to this project yet.
    </div>
  );
}

/** Design simple mode — Office dockview shell (chat + design tabs), no terminal/VS Code. */
export function DesignSimplePane({
  project,
  workspaceId,
  onToggleAdvanced,
  showAdvancedToggle,
}: DesignSimplePaneProps) {
  const { sessionId, hasTask } = useDesignTaskBinding(project?.task_id);
  const taskId = project?.task_id ?? "";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <DesignEditorTopbar
        project={project}
        workspaceId={workspaceId}
        advanced={false}
        onToggleAdvanced={onToggleAdvanced}
        showAdvancedToggle={showAdvancedToggle}
      />
      {hasTask ? (
        <DesignDockviewLayout
          taskId={taskId}
          sessionId={sessionId}
          projectId={project?.id}
          projectKind={project?.kind}
          variant="simple"
        />
      ) : (
        <DesignSimpleNoTaskState />
      )}
    </div>
  );
}
