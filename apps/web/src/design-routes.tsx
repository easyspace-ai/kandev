import { useEffect, useState } from "react";
import { DesignPageClient } from "@/app/design/page-client";
import { DesignAgentsPageClient } from "@/app/design/agents/agents-page-client";
import { DesignAgentDetailPage } from "@/app/design/agents/design-agent-detail-page";
import { DesignSetupPageClient } from "@/app/design/setup/setup-wizard";
import DesignProjectEditorPage from "@/app/design/projects/[id]/page";
import { useAppStore, useAppStoreApi } from "@/components/state-provider";
import { useFeature } from "@/hooks/domains/features/use-feature";
import { fetchUserSettings, listWorkspaces } from "@/lib/api";
import { getDesignOnboardingState } from "@/lib/design/design-api";
import { useRouter, useSearchParams } from "@/lib/routing/client-router";
import { mapWorkspaceItem, readActiveWorkspaceCookie } from "@/lib/routing/route-bootstrap";
import { mapUserSettingsResponse } from "@/lib/ssr/user-settings";
import type { WorkspaceState } from "@/lib/state/slices/workspace/types";
import { OfficeTopbar } from "@/app/office/components/office-topbar";
import { TooltipProvider } from "@kandev/ui/tooltip";
import { cn } from "@/lib/utils";

type DesignBootstrapState = {
  complete: boolean;
  onboardingComplete: boolean | null;
};

export function designRouteKey(pathname: string): string {
  return normalizeDesignPath(pathname);
}

export function DesignRoutes({ pathname }: { pathname: string }) {
  const router = useRouter();
  const designEnabled = useFeature("design");
  const workspaces = useAppStore((s) => s.workspaces);
  const normalizedPathname = normalizeDesignPath(pathname);
  const routeWorkspaceId = useSearchParams().get("workspaceId");
  const bootstrap = useDesignRouteBootstrap(designEnabled, routeWorkspaceId);
  const setupRedirectHref = resolveDesignHomeSetupRedirect(
    normalizedPathname,
    bootstrap.complete,
    bootstrap.onboardingComplete,
    workspaces.items,
  );

  useEffect(() => {
    if (!designEnabled || !setupRedirectHref) return;
    router.replace(setupRedirectHref);
  }, [designEnabled, router, setupRedirectHref]);

  if (!designEnabled) {
    return <DesignUnavailable />;
  }

  if (normalizedPathname === "/design/setup") {
    return <DesignSetupRoute />;
  }

  if (
    setupRedirectHref ||
    shouldHoldDesignHomeForBootstrap(normalizedPathname, bootstrap.complete, workspaces)
  ) {
    return <DesignRouteLoading />;
  }

  const isProjectEditor = /^\/design\/projects\/[^/]+$/.test(normalizedPathname);

  return (
    <TooltipProvider>
      <div className="flex h-full min-h-0 flex-col">
        <OfficeTopbar />
        <main
          className={cn("flex-1 min-h-0", isProjectEditor ? "overflow-hidden" : "overflow-y-auto")}
        >
          {renderDesignRoute(normalizedPathname)}
        </main>
      </div>
    </TooltipProvider>
  );
}

function renderDesignRoute(pathname: string) {
  const projectId = matchSingle(pathname, /^\/design\/projects\/([^/]+)$/);
  if (projectId) {
    return <DesignProjectEditorPage params={{ id: projectId }} />;
  }
  if (pathname === "/design") {
    return <DesignPageClient />;
  }
  if (pathname === "/design/agents") {
    return <DesignAgentsPageClient />;
  }
  const agentProfileId = matchSingle(pathname, /^\/design\/agents\/([^/]+)$/);
  if (agentProfileId) {
    return <DesignAgentDetailPage profileId={agentProfileId} />;
  }
  return <DesignRouteFallback pathname={pathname} />;
}

function useDesignRouteBootstrap(
  designEnabled: boolean,
  routeWorkspaceId: string | null,
): DesignBootstrapState {
  const store = useAppStoreApi();
  const [bootstrap, setBootstrap] = useState<DesignBootstrapState>({
    complete: false,
    onboardingComplete: null,
  });

  useEffect(() => {
    if (!designEnabled) {
      setBootstrap({ complete: false, onboardingComplete: null });
      return;
    }
    let cancelled = false;
    setBootstrap({ complete: false, onboardingComplete: null });

    async function loadBootstrapState() {
      const [onboardingResponse, workspacesResponse, userSettingsResponse] = await Promise.all([
        getDesignOnboardingState({ cache: "no-store" }).catch(() => ({ complete: true })),
        listWorkspaces({ cache: "no-store" }).catch(() => ({ workspaces: [] })),
        fetchUserSettings({ cache: "no-store" }).catch(() => null),
      ]);
      if (cancelled) return;

      const onboardingComplete = onboardingResponse.complete;
      const workspaceItems = workspacesResponse.workspaces.map(mapWorkspaceItem);
      const designWorkspaceItems = workspaceItems.filter(isDesignWorkspace);
      const activeWorkspaceId = resolveActiveDesignWorkspaceId(
        designWorkspaceItems,
        routeWorkspaceId,
        readActiveWorkspaceCookie(),
        userSettingsResponse?.settings?.workspace_id ?? null,
      );

      store.getState().hydrate({
        workspaces: { items: workspaceItems, activeId: activeWorkspaceId },
        userSettings: {
          ...mapUserSettingsResponse(userSettingsResponse),
          workspaceId: activeWorkspaceId,
        },
      });

      setBootstrap({ complete: true, onboardingComplete });
    }

    void loadBootstrapState().catch(() => {
      if (!cancelled) setBootstrap({ complete: true, onboardingComplete: true });
    });
    return () => {
      cancelled = true;
    };
  }, [designEnabled, routeWorkspaceId, store]);

  return bootstrap;
}

function resolveActiveDesignWorkspaceId(
  workspaceItems: { id: string }[],
  routeWorkspaceId: string | null,
  cookieWorkspaceId: string | null,
  settingsWorkspaceId: string | null,
): string | null {
  return (
    workspaceItems.find((workspace) => workspace.id === routeWorkspaceId)?.id ??
    workspaceItems.find((workspace) => workspace.id === cookieWorkspaceId)?.id ??
    workspaceItems.find((workspace) => workspace.id === settingsWorkspaceId)?.id ??
    workspaceItems[0]?.id ??
    null
  );
}

export function resolveDesignHomeSetupRedirect(
  pathname: string,
  bootstrapComplete: boolean,
  onboardingComplete: boolean | null,
  workspaceItems: WorkspaceState["items"],
): "/design/setup" | "/design/setup?mode=new" | null {
  if (pathname !== "/design" || !bootstrapComplete) return null;
  if (onboardingComplete === false) return "/design/setup";
  return hasDesignWorkspace(workspaceItems) ? null : "/design/setup?mode=new";
}

function shouldHoldDesignHomeForBootstrap(
  pathname: string,
  bootstrapComplete: boolean,
  workspaces: WorkspaceState,
): boolean {
  return (
    pathname === "/design" &&
    !bootstrapComplete &&
    (!hasDesignWorkspace(workspaces.items) || !workspaces.activeId)
  );
}

function hasDesignWorkspace(workspaceItems: WorkspaceState["items"]): boolean {
  return workspaceItems.some(isDesignWorkspace);
}

function isDesignWorkspace(workspace: { design_workflow_id?: string | null }): boolean {
  return Boolean(workspace.design_workflow_id);
}

function DesignSetupRoute() {
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode") ?? undefined;
  return <DesignSetupPageClient mode={mode} />;
}

function DesignUnavailable() {
  return (
    <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
      Design is not enabled for this runtime.
    </div>
  );
}

function DesignRouteLoading() {
  return (
    <div className="flex h-full items-center justify-center">
      <span className="text-sm text-muted-foreground">Loading...</span>
    </div>
  );
}

function DesignRouteFallback({ pathname }: { pathname: string }) {
  return (
    <div className="p-6 text-sm text-muted-foreground">
      This Design route is not wired yet: <span className="font-mono">{pathname}</span>
    </div>
  );
}

function matchSingle(pathname: string, pattern: RegExp): string | null {
  const match = pathname.match(pattern);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

function normalizeDesignPath(pathname: string): string {
  if (!pathname || pathname === "/design/") return "/design";
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}
