"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kandev/ui/select";
import { useDesignAgentAssign } from "@/hooks/use-design-agent-assign";

type DesignAgentSelectorProps = {
  taskId: string | null;
  sessionId?: string | null;
};

export function DesignAgentSelector({ taskId, sessionId = null }: DesignAgentSelectorProps) {
  const { value, onChange, agents } = useDesignAgentAssign(taskId, sessionId ?? null);
  if (!taskId || agents.length === 0) return null;

  return (
    <Select value={value ?? agents[0]?.id} onValueChange={(id) => void onChange(id)}>
      <SelectTrigger
        className="h-7 w-[160px] text-xs cursor-pointer"
        data-testid="design-agent-selector"
      >
        <SelectValue placeholder="Design agent" />
      </SelectTrigger>
      <SelectContent>
        {agents.map((agent) => (
          <SelectItem key={agent.id} value={agent.id} className="cursor-pointer">
            {(agent.icon ? agent.icon + " " : "") + agent.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
