"use client";

import { useAppStore } from "@/components/state-provider";
import { AgentMemoryTab } from "../components/agent-memory-tab";

type Props = { agentId: string };

export default function AgentMemoryPage({ agentId }: Props) {
  const agent = useAppStore((s) => s.office.agentProfiles.find((a) => a.id === agentId));
  if (!agent) return null;
  return <AgentMemoryTab agent={agent} />;
}
