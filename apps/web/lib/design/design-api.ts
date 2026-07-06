import { fetchJson, type ApiRequestOptions } from "@/lib/api/client";
import { getBackendConfig } from "@/lib/config";
import type { DashboardSpec } from "@/lib/design/dashboard-types";

export type DesignProject = {
  id: string;
  workspace_id: string;
  task_id?: string;
  name: string;
  kind: string;
  template: string;
  status: string;
  status_message?: string;
  project_path: string;
  preview_port?: number;
  created_at: string;
  updated_at: string;
};

export type DesignTemplate = {
  id: string;
  name: string;
  nameZh?: string;
  description?: string;
  descriptionZh?: string;
  category?: string;
  stack?: string;
  kind?: string;
  features?: string[];
  tags?: string[];
};

export type DesignOnboardingState = {
  complete: boolean;
  workspace_id?: string;
};

export type CompleteDesignOnboardingRequest = {
  workspace_name?: string;
  agent_profile_id?: string;
  executor_preference?: string;
};

export type CreateDesignProjectRequest = {
  name: string;
  templateId?: string;
  kind?: string;
  prompt?: string;
};

export type DesignFileContent = {
  path: string;
  content: string;
};

function projectQuery(projectId: string, workspaceId: string) {
  return `/api/v1/design/projects/${encodeURIComponent(projectId)}?workspaceId=${encodeURIComponent(workspaceId)}`;
}

function projectFilesQuery(projectId: string, workspaceId: string, filePath?: string) {
  const base = `/api/v1/design/projects/${encodeURIComponent(projectId)}/files`;
  const pathSuffix = filePath ? `/${filePath.split("/").map(encodeURIComponent).join("/")}` : "";
  return `${base}${pathSuffix}?workspaceId=${encodeURIComponent(workspaceId)}`;
}

/** API-relative preview base path (trailing slash for iframe root). */
export function designPreviewPath(projectId: string, workspaceId?: string): string {
  const base = `/api/v1/design/projects/${encodeURIComponent(projectId)}/preview/`;
  if (!workspaceId) return base;
  return `${base}?workspaceId=${encodeURIComponent(workspaceId)}`;
}

/** Absolute preview URL for BrowserPanel iframe src. */
export function designPreviewUrl(projectId: string, workspaceId?: string): string {
  const baseUrl = getBackendConfig().apiBaseUrl;
  return `${baseUrl}${designPreviewPath(projectId, workspaceId)}`;
}

export type DesignDevServerInfo = {
  running: boolean;
  healthy: boolean;
  port?: number;
  exitError?: string;
  starting?: boolean;
};

export type DesignDevServerStatus = {
  status: string;
  status_message?: string;
  devServer?: DesignDevServerInfo;
  preview?: string;
};

export function getDesignDevServerStatus(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<DesignDevServerStatus>(
    `/api/v1/design/projects/${encodeURIComponent(projectId)}/dev-server/status?workspaceId=${encodeURIComponent(workspaceId)}`,
    options,
  );
}

export async function ensureDesignDevServer(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  const status = await getDesignDevServerStatus(projectId, workspaceId, options);
  if (status.status === "running" && status.devServer?.healthy) {
    return status;
  }
  await restartDesignDevServer(projectId, workspaceId, options);
  return getDesignDevServerStatus(projectId, workspaceId, { ...options, cache: "no-store" });
}

export function listDesignProjects(workspaceId: string, options?: ApiRequestOptions) {
  return fetchJson<{ projects: DesignProject[] }>(
    `/api/v1/design/projects?workspaceId=${encodeURIComponent(workspaceId)}`,
    options,
  );
}

export function getDesignProject(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<DesignProject>(projectQuery(projectId, workspaceId), options);
}

export function createDesignProject(
  workspaceId: string,
  payload: CreateDesignProjectRequest,
  options?: ApiRequestOptions,
) {
  return fetchJson<DesignProject>(
    `/api/v1/design/projects?workspaceId=${encodeURIComponent(workspaceId)}`,
    {
      ...options,
      init: {
        method: "POST",
        body: JSON.stringify(payload),
        ...options?.init,
      },
    },
  );
}

export function deleteDesignProject(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<void>(projectQuery(projectId, workspaceId), {
    ...options,
    init: { method: "DELETE", ...options?.init },
  });
}

export function restartDesignDevServer(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<{ ok: boolean }>(
    `/api/v1/design/projects/${encodeURIComponent(projectId)}/dev-server/restart?workspaceId=${encodeURIComponent(workspaceId)}`,
    {
      ...options,
      init: { method: "POST", ...options?.init },
    },
  );
}

export function listDesignProjectFiles(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<string[]>(projectFilesQuery(projectId, workspaceId), options);
}

export function readDesignProjectFile(
  projectId: string,
  workspaceId: string,
  filePath: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<DesignFileContent>(projectFilesQuery(projectId, workspaceId, filePath), options);
}

export function writeDesignProjectFile(
  projectId: string,
  workspaceId: string,
  filePath: string,
  content: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<{ path: string; ok: boolean }>(
    projectFilesQuery(projectId, workspaceId, filePath),
    {
      ...options,
      init: {
        method: "PUT",
        body: JSON.stringify({ content }),
        ...options?.init,
      },
    },
  );
}

export function listDesignTemplates(options?: ApiRequestOptions) {
  return fetchJson<{ templates: DesignTemplate[] }>("/api/v1/design/templates", options);
}

export function getDesignOnboardingState(options?: ApiRequestOptions) {
  return fetchJson<DesignOnboardingState>("/api/v1/design/onboarding-state", options);
}

export function completeDesignOnboarding(
  payload: CompleteDesignOnboardingRequest,
  options?: ApiRequestOptions,
) {
  return fetchJson<DesignOnboardingState>("/api/v1/design/onboarding/complete", {
    ...options,
    init: {
      method: "POST",
      body: JSON.stringify(payload),
      ...options?.init,
    },
  });
}

function designProjectPath(projectId: string, workspaceId: string, suffix: string) {
  return `/api/v1/design/projects/${encodeURIComponent(projectId)}/${suffix}?workspaceId=${encodeURIComponent(workspaceId)}`;
}

export type DesignDirectSaveChange =
  | { type: "text"; oldText: string; newText: string }
  | { type: "style"; property: string; value: string };

export type DesignDirectSaveResult = {
  success: boolean;
  file: string;
  applied: Array<{ type: string; property?: string; success: boolean; reason?: string }>;
  failedCount: number;
};

export function designDirectSave(
  projectId: string,
  workspaceId: string,
  body: {
    sourceLocation: { file: string; line: number; col: number };
    changes: DesignDirectSaveChange[];
  },
  options?: ApiRequestOptions,
) {
  return fetchJson<{ data: DesignDirectSaveResult }>(
    designProjectPath(projectId, workspaceId, "visual-edit/direct-save"),
    {
      ...options,
      init: {
        method: "POST",
        body: JSON.stringify(body),
        ...options?.init,
      },
    },
  ).then((res) => res.data);
}

export function designEnableSourceMapping(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<{ data: { success: boolean; preview: string } }>(
    designProjectPath(projectId, workspaceId, "visual-edit/enable-source-mapping"),
    {
      ...options,
      init: { method: "POST", ...options?.init },
    },
  ).then((res) => res.data);
}

export function getDesignDashboard(
  projectId: string,
  workspaceId: string,
  name: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<DashboardSpec>(
    designProjectPath(projectId, workspaceId, `dashboards/${encodeURIComponent(name)}`),
    options,
  );
}

export function putDesignDashboard(
  projectId: string,
  workspaceId: string,
  name: string,
  spec: DashboardSpec,
  options?: ApiRequestOptions,
) {
  return fetchJson<{ ok: boolean; name: string }>(
    designProjectPath(projectId, workspaceId, `dashboards/${encodeURIComponent(name)}`),
    {
      ...options,
      init: {
        method: "PUT",
        body: JSON.stringify(spec),
        ...options?.init,
      },
    },
  );
}
