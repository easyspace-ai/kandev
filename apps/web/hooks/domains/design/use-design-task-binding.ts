"use client";

import { useEffect } from "react";
import { useAdvancedSession } from "@/app/office/tasks/[id]/use-advanced-session";
import { useAppStore } from "@/components/state-provider";
import { useEnsureTaskSession } from "@/hooks/domains/session/use-ensure-task-session";

/** Wire a design project's bound task into the global session store. */
export function useDesignTaskBinding(taskId: string | null | undefined) {
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  const setActiveTask = useAppStore((s) => s.setActiveTask);
  const effectiveTaskId = taskId ?? "";
  const { sessionId } = useAdvancedSession(effectiveTaskId);
  useEnsureTaskSession(taskId ? { id: taskId } : null, { enabled: Boolean(taskId) });

  useEffect(() => {
    if (!taskId) return;
    if (sessionId) setActiveSession(taskId, sessionId);
    else setActiveTask(taskId);
  }, [taskId, sessionId, setActiveSession, setActiveTask]);

  return { taskId, sessionId, hasTask: Boolean(taskId) };
}
