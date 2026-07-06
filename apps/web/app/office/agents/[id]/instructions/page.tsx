"use client";

import { useAppStore } from "@/components/state-provider";
import { AgentInstructionsTab } from "../components/agent-instructions-tab";

type Props = { agentId: string };

export default function AgentInstructionsPage({ agentId }: Props) {
  const agent = useAppStore((s) => s.office.agentProfiles.find((a) => a.id === agentId));
  if (!agent) return null;
  return <AgentInstructionsTab agent={agent} />;
}
