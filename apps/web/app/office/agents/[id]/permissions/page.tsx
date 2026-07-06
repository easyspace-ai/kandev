"use client";

import { useAppStore } from "@/components/state-provider";
import { AgentPermissionsTab } from "../components/agent-permissions-tab";

type Props = { agentId: string };

export default function AgentPermissionsPage({ agentId }: Props) {
  const agent = useAppStore((s) => s.office.agentProfiles.find((a) => a.id === agentId));
  if (!agent) return null;
  return <AgentPermissionsTab agent={agent} />;
}
