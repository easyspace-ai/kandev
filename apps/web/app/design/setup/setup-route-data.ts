import { fetchUserSettings, listAgents } from "@/lib/api/domains/settings-api";
import { listWorkspaces } from "@/lib/api/domains/workspace-api";
import { getDesignOnboardingState, type DesignOnboardingState } from "@/lib/design/design-api";
import type { AgentProfileOption } from "@/lib/state/slices/settings/types";
import { toAgentProfileOption } from "@/lib/state/slices/settings/types";
import type { Agent } from "@/lib/types/http";

export type DesignSetupWizardProps = {
  agentProfiles: AgentProfileOption[];
  mode?: string;
  defaultAgentProfileId: string;
  suggestedWorkspaceName: string;
};

export type DesignSetupRouteData =
  | { kind: "redirect"; href: string }
  | { kind: "wizard"; props: DesignSetupWizardProps };

export async function loadDesignSetupRouteData(mode?: string): Promise<DesignSetupRouteData> {
  const isNewMode = mode === "new";
  const requestOptions = { cache: "no-store" as const };

  const onboarding = await getDesignOnboardingState(requestOptions).catch(
    (): DesignOnboardingState => ({ complete: false }),
  );
  if (onboarding.complete && !isNewMode) {
    const ws = onboarding.workspace_id;
    return {
      kind: "redirect",
      href: ws ? `/design?workspaceId=${encodeURIComponent(ws)}` : "/design",
    };
  }

  const [agentsResponse, userSettings, workspacesResponse] = await Promise.all([
    listAgents(requestOptions).catch(() => ({
      agents: [] as Agent[],
      total: 0,
    })),
    fetchUserSettings(requestOptions).catch(() => null),
    listWorkspaces(requestOptions).catch(() => ({ workspaces: [] })),
  ]);

  const profiles = agentsResponse.agents.flatMap((agent) =>
    agent.profiles.map((p) => toAgentProfileOption(agent, p)),
  );

  const defaultProfileId = pickDefaultProfile(
    userSettings?.settings?.default_utility_agent_id,
    profiles,
  );
  const existingDesignNames = workspacesResponse.workspaces
    .filter((ws) => ws.design_workflow_id)
    .map((ws) => ws.name);

  return {
    kind: "wizard",
    props: {
      agentProfiles: profiles,
      mode,
      defaultAgentProfileId: defaultProfileId,
      suggestedWorkspaceName: suggestDesignWorkspaceName(existingDesignNames),
    },
  };
}

function suggestDesignWorkspaceName(existing: string[]): string {
  const base = "Design Workspace";
  const taken = new Set(existing);
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${base} ${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return base;
}

function pickDefaultProfile(
  preferred: string | undefined | null,
  profiles: Array<{ id: string; agent_id: string; label?: string }>,
): string {
  if (!profiles.length) return "";
  const designBuilder = profiles.find((p) => p.label?.includes("Design Builder"));
  if (designBuilder) return designBuilder.id;
  if (preferred) {
    const match = profiles.find((p) => p.agent_id === preferred);
    if (match) return match.id;
  }
  return profiles[0]?.id ?? "";
}
