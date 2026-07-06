import { fetchJson, type ApiRequestOptions } from "@/lib/api/client";

export type DesignAgentProfile = {
  id: string;
  name: string;
  icon?: string;
  role?: string;
  agent_id?: string;
  agent_display_name?: string;
  skill_ids?: string;
  desired_skills?: string;
  custom_prompt?: string;
  workspace_id?: string;
};

export type DesignAgentPatch = Partial<
  Pick<DesignAgentProfile, "name" | "icon" | "skill_ids" | "desired_skills" | "custom_prompt">
>;

const BASE = "/api/v1/design";

export function parseJsonStringArray(value?: string): string[] {
  if (!value?.trim()) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is string => typeof entry === "string");
  } catch {
    return [];
  }
}

export function stringifyJsonStringArray(values: string[]): string {
  return JSON.stringify(values);
}

export async function listDesignAgents(workspaceId: string, options?: ApiRequestOptions) {
  return fetchJson<{ agents: DesignAgentProfile[] }>(
    `${BASE}/workspaces/${encodeURIComponent(workspaceId)}/agents`,
    options,
  );
}

export async function getDesignAgent(agentId: string, options?: ApiRequestOptions) {
  return fetchJson<{ agent: DesignAgentProfile }>(
    `${BASE}/agents/${encodeURIComponent(agentId)}`,
    options,
  );
}

export async function patchDesignAgent(
  agentId: string,
  body: DesignAgentPatch,
  options?: ApiRequestOptions,
) {
  return fetchJson<{ agent: DesignAgentProfile }>(`${BASE}/agents/${encodeURIComponent(agentId)}`, {
    ...options,
    method: "PATCH",
    body: JSON.stringify(body),
  });
}
