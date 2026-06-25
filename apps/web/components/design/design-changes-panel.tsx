"use client";

import { memo, useCallback } from "react";
import { ChangesPanel } from "@/components/task/changes-panel";
import { PanelBody, PanelRoot } from "@/components/task/panel-primitives";
import { useDesignProjectAdapter } from "@/hooks/domains/design/use-design-project-adapter";
import { useDesignTaskBinding } from "@/hooks/domains/design/use-design-task-binding";

function ChangesPlaceholder() {
  return (
    <PanelRoot className="h-full min-h-0">
      <PanelBody className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Changes — bind a task to track file diffs
      </PanelBody>
    </PanelRoot>
  );
}

/** Design workspace changes panel — session git when task is bound, placeholder otherwise. */
export const DesignChangesPanel = memo(function DesignChangesPanel() {
  const { project, openFileByPath } = useDesignProjectAdapter();
  const { hasTask } = useDesignTaskBinding(project?.task_id);

  const handleEditFile = useCallback((path: string) => void openFileByPath(path), [openFileByPath]);
  const noop = useCallback(() => {}, []);

  if (!hasTask) return <ChangesPlaceholder />;

  return (
    <ChangesPanel
      onOpenDiffFile={noop}
      onEditFile={handleEditFile}
      onOpenCommitDetail={noop}
      onOpenDiffAll={noop}
      onOpenReview={noop}
    />
  );
});
