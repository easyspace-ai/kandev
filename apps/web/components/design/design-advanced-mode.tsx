"use client";

import dynamic from "@/lib/routing/client-dynamic";
import { IconInfoCircle } from "@tabler/icons-react";
import { DesignEditorTopbar } from "@/components/design/design-editor-topbar";
import { useDesignTaskBinding } from "@/hooks/domains/design/use-design-task-binding";
import { useAdvancedSession } from "@/app/office/tasks/[id]/use-advanced-session";
import type { DesignProject } from "@/lib/design/design-api";

const DesignDockviewLayout = dynamic(
  () =>
    import("@/components/design/design-dockview-layout").then((m) => ({
      default: m.DesignDockviewLayout,
    })),
  { ssr: false },
);

type DesignAdvancedModeProps = {
  project: DesignProject | null;
  workspaceId: string;
  onToggleSimple: () => void;
};

export function DesignAdvancedMode({
  project,
  workspaceId,
  onToggleSimple,
}: DesignAdvancedModeProps) {
  const taskId = project?.task_id ?? "";
  const { sessionId } = useDesignTaskBinding(project?.task_id);
  const { isSessionEnded } = useAdvancedSession(taskId);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <DesignEditorTopbar
        project={project}
        workspaceId={workspaceId}
        advanced
        onToggleAdvanced={onToggleSimple}
        showAdvancedToggle={Boolean(project?.task_id)}
      />
      {isSessionEnded && (
        <div className="flex shrink-0 items-center gap-2 border-b border-border bg-muted px-4 py-2">
          <IconInfoCircle className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Agent session ended</span>
        </div>
      )}
      <DesignDockviewLayout
        taskId={taskId}
        sessionId={sessionId}
        projectId={project?.id}
        projectKind={project?.kind}
        variant="advanced"
      />
    </div>
  );
}
