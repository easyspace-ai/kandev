"use client";

import { useAppStore } from "@/components/state-provider";
import { AgentChannelsTab } from "../components/agent-channels-tab";

type Props = { agentId: string };

export default function AgentChannelsPage({ agentId }: Props) {
  const agent = useAppStore((s) => s.office.agentProfiles.find((a) => a.id === agentId));
  if (!agent) return null;
  return <AgentChannelsTab agent={agent} />;
}
