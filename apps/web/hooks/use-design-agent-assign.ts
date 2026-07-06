"use client";

import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { useAppStore, useAppStoreApi } from "@/components/state-provider";
import { updateTask } from "@/lib/api/domains/kanban-api";
import { getWebSocketClient } from "@/lib/ws/connection";
import { useDesignAgents } from "@/hooks/use-design-agents";
import { useTaskSessions } from "@/hooks/use-task-sessions";
import { performLayoutSwitch } from "@/lib/state/dockview-store";
import type { Task } from "@/lib/types/http";

const META_AGENT_PROFILE = "agent_profile_id";

function readTaskAgentProfileId(task: Task | undefined): string | undefined {
  const fromMeta = task?.metadata?.[META_AGENT_PROFILE];
  if (typeof fromMeta === "string" && fromMeta.trim()) return fromMeta;
  const assignee = (task as Task & { assignee_agent_profile_id?: string })
    ?.assignee_agent_profile_id;
  return assignee?.trim() || undefined;
}

export function useDesignAgentAssign(taskId: string | null, activeSessionId: string | null) {
  const storeApi = useAppStoreApi();
  const setActiveSession = useAppStore((s) => s.setActiveSession);
  const task = useAppStore((s) =>
    taskId ? s.kanban.tasks.find((t) => t.id === taskId) : undefined,
  );
  const { agents } = useDesignAgents();
  const { sessions, loadSessions } = useTaskSessions(taskId);

  const value = useMemo(() => {
    const current = readTaskAgentProfileId(task);
    if (current && agents.some((a) => a.id === current)) return current;
    return agents[0]?.id;
  }, [task, agents]);

  const switchToProfileSession = useCallback(
    async (profileId: string) => {
      if (!taskId) return;
      await loadSessions(true);
      const latest = storeApi.getState().taskSessionsByTask.itemsByTaskId[taskId] ?? sessions;
      const existing = latest.find((s) => s.agent_profile_id === profileId);
      if (existing) {
        const state = storeApi.getState();
        const oldSessionId = state.tasks.activeSessionId;
        const oldEnvId = oldSessionId
          ? (state.environmentIdBySessionId[oldSessionId] ?? null)
          : null;
        const newEnvId = state.environmentIdBySessionId[existing.id] ?? null;
        setActiveSession(taskId, existing.id);
        if (newEnvId) performLayoutSwitch(oldEnvId, newEnvId, existing.id);
        return;
      }
      const client = getWebSocketClient();
      if (!client) return;
      const resp = await client.request<{ session_id?: string }>(
        "session.launch",
        { task_id: taskId, intent: "start", agent_profile_id: profileId },
        30000,
      );
      if (resp?.session_id) {
        setActiveSession(taskId, resp.session_id);
      }
      await loadSessions(true);
    },
    [taskId, sessions, storeApi, setActiveSession, loadSessions],
  );

  const onChange = useCallback(
    async (profileId: string) => {
      if (!taskId || !profileId || profileId === value) return;
      const mergedMetadata = {
        ...(task?.metadata ?? {}),
        [META_AGENT_PROFILE]: profileId,
      };
      try {
        await updateTask(taskId, {
          metadata: mergedMetadata,
          assignee_agent_profile_id: profileId,
        });
        storeApi.getState().patchTaskInStore(taskId, { metadata: mergedMetadata });
        await switchToProfileSession(profileId);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to update design agent";
        toast.error(message);
      }
    },
    [taskId, value, task?.metadata, storeApi, switchToProfileSession],
  );

  return { value, onChange, agents, activeSessionId };
}
