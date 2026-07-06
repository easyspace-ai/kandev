"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/routing/app-link";
import { useAppStore } from "@/components/state-provider";
import { listDesignAgents, type DesignAgentProfile } from "@/lib/design/design-agents-api";
import { PageHeader } from "@/app/office/components/shared/page-header";

export function DesignAgentsPageClient() {
  const workspaceId = useAppStore((s) => s.workspaces.activeId);
  const [agents, setAgents] = useState<DesignAgentProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const res = await listDesignAgents(workspaceId);
      setAgents(res.agents ?? []);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const renderContent = () => {
    if (loading) return <p className="text-sm text-muted-foreground">Loading agents…</p>;
    if (agents.length === 0) {
      return (
        <p className="text-sm text-muted-foreground">
          No design agents yet. Complete design setup to seed Website, Modular, Dashboard, and PPT
          roles.
        </p>
      );
    }
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {agents.map((agent) => (
          <Link
            key={agent.id}
            href={`/design/agents/${agent.id}`}
            className="cursor-pointer rounded-lg border border-border p-4 transition-colors hover:border-primary/50"
            data-testid={`design-agent-card-${agent.id}`}
          >
            <div className="flex items-center gap-2">
              <span className="text-lg">{agent.icon || "🤖"}</span>
              <div>
                <p className="text-sm font-medium">{agent.name}</p>
                <p className="text-xs text-muted-foreground">{agent.role || "design"}</p>
              </div>
            </div>
            {agent.custom_prompt && (
              <p className="mt-2 text-xs text-muted-foreground line-clamp-3">
                {agent.custom_prompt}
              </p>
            )}
            <p className="mt-3 text-xs text-primary">Configure skills, MCP, and prompts →</p>
          </Link>
        ))}
      </div>
    );
  };

  return (
    <div className="p-6 space-y-4">
      <PageHeader title="Design Agents" />
      {renderContent()}
    </div>
  );
}
