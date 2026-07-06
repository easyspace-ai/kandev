"use client";

import Link from "@/components/routing/app-link";
import { IconArrowLeft } from "@tabler/icons-react";
import { Badge } from "@kandev/ui/badge";
import { Button } from "@kandev/ui/button";
import type { DesignAgentProfile } from "@/lib/design/design-agents-api";

type DesignAgentDetailHeaderProps = {
  agent?: DesignAgentProfile;
  isMissing?: boolean;
  isDirty: boolean;
  saving: boolean;
  onSave: () => void;
};

export function DesignAgentDetailHeader({
  agent,
  isMissing = false,
  isDirty,
  saving,
  onSave,
}: DesignAgentDetailHeaderProps) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="cursor-pointer">
          <Link href="/design/agents">
            <IconArrowLeft className="mr-2 h-4 w-4" />
            Design Agents
          </Link>
        </Button>
        {!isMissing ? (
          <Button
            onClick={onSave}
            disabled={!isDirty || saving}
            className="cursor-pointer"
            data-testid="design-agent-save"
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        ) : null}
      </div>
      {isMissing && <p className="text-sm text-muted-foreground">Design agent not found.</p>}
      {!isMissing && agent ? (
        <div className="flex items-center gap-3">
          <span className="text-2xl">{agent.icon || "🤖"}</span>
          <div>
            <h1 className="text-lg font-semibold">{agent.name}</h1>
            {agent.role ? (
              <Badge variant="outline" className="mt-1 text-xs">
                {agent.role}
              </Badge>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
