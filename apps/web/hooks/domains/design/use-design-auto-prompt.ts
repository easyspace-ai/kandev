"use client";

import { useEffect, useRef } from "react";
import { launchSession } from "@/lib/services/session-launch-service";
import { takeDesignProjectBrief } from "@/lib/design/design-auto-prompt";

/** Sends a stashed design brief once when the task session is first ensured. */
export function useDesignAutoPrompt(taskId: string, sessionId: string | null, projectId: string) {
  const sentRef = useRef(false);

  useEffect(() => {
    if (!taskId || !sessionId || !projectId || sentRef.current) return;
    const brief = takeDesignProjectBrief(projectId);
    if (!brief) return;
    sentRef.current = true;
    void launchSession({
      task_id: taskId,
      session_id: sessionId,
      intent: "start",
      prompt: brief,
      auto_start: true,
    }).catch(() => {
      sentRef.current = false;
    });
  }, [taskId, sessionId, projectId]);
}
