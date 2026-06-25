import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchUserSettings, listAgents } from "@/lib/api/domains/settings-api";
import { listWorkspaces } from "@/lib/api/domains/workspace-api";
import { getDesignOnboardingState } from "@/lib/design/design-api";
import type { Agent, ListWorkspacesResponse, UserSettingsResponse } from "@/lib/types/http";
import { loadDesignSetupRouteData } from "./setup-route-data";

vi.mock("@/lib/design/design-api", () => ({
  getDesignOnboardingState: vi.fn(),
}));

vi.mock("@/lib/api/domains/settings-api", () => ({
  fetchUserSettings: vi.fn(),
  listAgents: vi.fn(),
}));

vi.mock("@/lib/api/domains/workspace-api", () => ({
  listWorkspaces: vi.fn(),
}));

const mockGetDesignOnboardingState = vi.mocked(getDesignOnboardingState);
const mockFetchUserSettings = vi.mocked(fetchUserSettings);
const mockListAgents = vi.mocked(listAgents);
const mockListWorkspaces = vi.mocked(listWorkspaces);

beforeEach(() => {
  vi.resetAllMocks();
  mockGetDesignOnboardingState.mockResolvedValue({ complete: false });
  mockListAgents.mockResolvedValue({ agents: [], total: 0 });
  mockFetchUserSettings.mockResolvedValue(emptyUserSettings());
  mockListWorkspaces.mockResolvedValue(workspaces([]));
});

describe("loadDesignSetupRouteData", () => {
  it("redirects when onboarding is complete and mode is not new", async () => {
    mockGetDesignOnboardingState.mockResolvedValueOnce({
      complete: true,
      workspace_id: "ws-design-1",
    });

    await expect(loadDesignSetupRouteData()).resolves.toEqual({
      kind: "redirect",
      href: "/design?workspaceId=ws-design-1",
    });
  });

  it("returns wizard props when onboarding is incomplete", async () => {
    mockListAgents.mockResolvedValueOnce({
      agents: [agent("agent-a", "Agent A", ["profile-a"])],
      total: 1,
    });

    await expect(loadDesignSetupRouteData("new")).resolves.toMatchObject({
      kind: "wizard",
      props: {
        mode: "new",
        defaultAgentProfileId: "profile-a",
        suggestedWorkspaceName: "Design Workspace",
      },
    });
  });

  it("suggests Design Workspace 2 when the base name is taken", async () => {
    mockListWorkspaces.mockResolvedValueOnce(
      workspaces([{ id: "ws-1", name: "Design Workspace", design_workflow_id: "flow-1" }]),
    );

    const data = await loadDesignSetupRouteData("new");

    expect(data).toMatchObject({
      kind: "wizard",
      props: {
        suggestedWorkspaceName: "Design Workspace 2",
      },
    });
  });

  it("falls back to an empty wizard when API calls fail", async () => {
    mockGetDesignOnboardingState.mockRejectedValueOnce(new Error("offline"));
    mockListAgents.mockRejectedValueOnce(new Error("offline"));
    mockFetchUserSettings.mockRejectedValueOnce(new Error("offline"));
    mockListWorkspaces.mockRejectedValueOnce(new Error("offline"));

    await expect(loadDesignSetupRouteData("new")).resolves.toEqual({
      kind: "wizard",
      props: {
        agentProfiles: [],
        mode: "new",
        defaultAgentProfileId: "",
        suggestedWorkspaceName: "Design Workspace",
      },
    });
  });
});

function agent(id: string, name: string, profileIds: string[]): Agent {
  return {
    id,
    name,
    supports_mcp: false,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    profiles: profileIds.map((profileId) => ({
      id: profileId,
      name: `${name} Profile`,
      agentDisplayName: name,
    })),
  } as unknown as Agent;
}

function emptyUserSettings(): UserSettingsResponse {
  return userSettings({});
}

function userSettings(settings: Partial<UserSettingsResponse["settings"]>): UserSettingsResponse {
  return {
    settings: {
      user_id: "user-1",
      workspace_id: "" as unknown as UserSettingsResponse["settings"]["workspace_id"],
      workflow_filter_id: "",
      repository_ids: [],
      updated_at: "2026-01-01T00:00:00Z",
      ...settings,
    },
  };
}

function workspaces(items: Array<Record<string, unknown>>): ListWorkspacesResponse {
  return { workspaces: items, total: items.length } as ListWorkspacesResponse;
}
