"use client";

import { useAppStore } from "@/components/state-provider";
import { AgentSkillsTab } from "../components/agent-skills-tab";

type Props = { agentId: string };

export default function AgentSkillsPage({ agentId }: Props) {
  const agent = useAppStore((s) => s.office.agentProfiles.find((a) => a.id === agentId));
  if (!agent) return null;
  return <AgentSkillsTab agent={agent} />;
}
