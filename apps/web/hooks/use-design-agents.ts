"use client";

import { useCallback, useEffect, useState } from "react";
import { useAppStore } from "@/components/state-provider";
import { useInDesign } from "@/hooks/use-in-design";
import { listDesignAgents, type DesignAgentProfile } from "@/lib/design/design-agents-api";

export function useDesignAgents() {
  const inDesign = useInDesign();
  const workspaceId = useAppStore((s) => s.workspaces.activeId);
  const [agents, setAgents] = useState<DesignAgentProfile[]>([]);

  const reload = useCallback(async () => {
    if (!inDesign || !workspaceId) {
      setAgents([]);
      return;
    }
    const res = await listDesignAgents(workspaceId).catch(() => ({ agents: [] }));
    setAgents(res.agents ?? []);
  }, [inDesign, workspaceId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { agents, reload, enabled: inDesign && !!workspaceId };
}
