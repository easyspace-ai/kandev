"use client";

import { useAppStore } from "@/components/state-provider";
import { AgentConfigurationTab } from "../components/agent-configuration-tab";

type Props = { agentId: string };

export default function AgentConfigurationPage({ agentId }: Props) {
  const agent = useAppStore((s) => s.office.agentProfiles.find((a) => a.id === agentId));
  if (!agent) return null;
  return <AgentConfigurationTab agent={agent} />;
}
