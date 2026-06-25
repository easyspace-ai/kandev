export type SidebarWorkspace = {
  id: string;
  office_workflow_id?: string | null;
  design_workflow_id?: string | null;
};

export const LAST_KANBAN_WORKSPACE_KEY = "kandev.lastKanbanWorkspaceId";
export const ACTIVE_WORKSPACE_COOKIE = "kandev-active-workspace";
export const OFFICE_ACTIVE_WORKSPACE_COOKIE = "office-active-workspace";
export const DESIGN_ACTIVE_WORKSPACE_COOKIE = "design-active-workspace";
const ACTIVE_WORKSPACE_COOKIE_MAX_AGE = 31536000;

export function isOfficeWorkspace(workspace: SidebarWorkspace | undefined): boolean {
  return Boolean(workspace?.office_workflow_id);
}

export function isDesignWorkspace(workspace: SidebarWorkspace | undefined): boolean {
  return Boolean(workspace?.design_workflow_id);
}

export function isKanbanWorkspace(workspace: SidebarWorkspace | undefined): boolean {
  return !isOfficeWorkspace(workspace) && !isDesignWorkspace(workspace);
}

export function workspaceHomeHref(workspace: SidebarWorkspace | undefined): string {
  if (!workspace) return "/";
  if (isOfficeWorkspace(workspace)) {
    return `/office?workspaceId=${workspace.id}`;
  }
  if (isDesignWorkspace(workspace)) {
    return `/design?workspaceId=${workspace.id}`;
  }
  return `/?workspaceId=${workspace.id}`;
}

export function rememberLastKanbanWorkspace(workspace: SidebarWorkspace | undefined): void {
  if (!workspace || !isKanbanWorkspace(workspace) || typeof window === "undefined") return;
  window.localStorage.setItem(LAST_KANBAN_WORKSPACE_KEY, workspace.id);
  writeWorkspaceCookie(ACTIVE_WORKSPACE_COOKIE, workspace.id);
}

export function rememberLastOfficeWorkspace(workspace: SidebarWorkspace | undefined): void {
  if (!workspace || !isOfficeWorkspace(workspace) || typeof document === "undefined") return;
  writeWorkspaceCookie(ACTIVE_WORKSPACE_COOKIE, workspace.id);
  writeWorkspaceCookie(OFFICE_ACTIVE_WORKSPACE_COOKIE, workspace.id);
}

export function rememberLastDesignWorkspace(workspace: SidebarWorkspace | undefined): void {
  if (!workspace || !isDesignWorkspace(workspace) || typeof document === "undefined") return;
  writeWorkspaceCookie(ACTIVE_WORKSPACE_COOKIE, workspace.id);
  writeWorkspaceCookie(DESIGN_ACTIVE_WORKSPACE_COOKIE, workspace.id);
}

export function resolveLastKanbanWorkspace(
  workspaces: SidebarWorkspace[],
): SidebarWorkspace | null {
  const kanbanWorkspaces = workspaces.filter(isKanbanWorkspace);
  if (kanbanWorkspaces.length === 0) return null;

  const activeCookieId =
    typeof document === "undefined" ? null : readCookieValue(ACTIVE_WORKSPACE_COOKIE);
  const activeCookieWorkspace = kanbanWorkspaces.find(
    (workspace) => workspace.id === activeCookieId,
  );
  if (activeCookieWorkspace) return activeCookieWorkspace;

  if (typeof window !== "undefined") {
    const storedId = window.localStorage.getItem(LAST_KANBAN_WORKSPACE_KEY);
    const stored = kanbanWorkspaces.find((workspace) => workspace.id === storedId);
    if (stored) return stored;
  }

  return kanbanWorkspaces[0] ?? null;
}

export function resolveLastOfficeWorkspace(
  workspaces: SidebarWorkspace[],
): SidebarWorkspace | null {
  const officeWorkspaces = workspaces.filter(isOfficeWorkspace);
  if (officeWorkspaces.length === 0) return null;

  const activeCookieId =
    typeof document === "undefined" ? null : readCookieValue(ACTIVE_WORKSPACE_COOKIE);
  const activeCookieWorkspace = officeWorkspaces.find(
    (workspace) => workspace.id === activeCookieId,
  );
  if (activeCookieWorkspace) return activeCookieWorkspace;

  const officeCookieId =
    typeof document === "undefined" ? null : readCookieValue(OFFICE_ACTIVE_WORKSPACE_COOKIE);
  const officeCookieWorkspace = officeWorkspaces.find(
    (workspace) => workspace.id === officeCookieId,
  );
  return officeCookieWorkspace ?? officeWorkspaces[0] ?? null;
}

export function resolveLastDesignWorkspace(
  workspaces: SidebarWorkspace[],
): SidebarWorkspace | null {
  const designWorkspaces = workspaces.filter(isDesignWorkspace);
  if (designWorkspaces.length === 0) return null;

  const activeCookieId =
    typeof document === "undefined" ? null : readCookieValue(ACTIVE_WORKSPACE_COOKIE);
  const activeCookieWorkspace = designWorkspaces.find(
    (workspace) => workspace.id === activeCookieId,
  );
  if (activeCookieWorkspace) return activeCookieWorkspace;

  const designCookieId =
    typeof document === "undefined" ? null : readCookieValue(DESIGN_ACTIVE_WORKSPACE_COOKIE);
  const designCookieWorkspace = designWorkspaces.find(
    (workspace) => workspace.id === designCookieId,
  );
  return designCookieWorkspace ?? designWorkspaces[0] ?? null;
}

function writeWorkspaceCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${ACTIVE_WORKSPACE_COOKIE_MAX_AGE}; samesite=strict`;
}

function readCookieValue(name: string): string | null {
  const prefix = `${encodeURIComponent(name)}=`;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  if (!match) return null;
  return decodeURIComponent(match.slice(prefix.length));
}
