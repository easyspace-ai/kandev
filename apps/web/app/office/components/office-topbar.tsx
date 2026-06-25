"use client";

import { useTranslation } from "react-i18next";
import { usePathname } from "@/lib/routing/client-router";

function usePageTitles() {
  const { t } = useTranslation();
  return {
    "/office": t("office.dashboard"),
    "/office/inbox": t("office.inbox"),
    "/office/tasks": t("office.tasks"),
    "/office/routines": t("office.routines"),
    "/office/projects": t("office.projects"),
    "/office/agents": t("office.agents"),
    "/office/workspace/org": t("office.workspace.org"),
    "/office/workspace/skills": t("office.workspace.skills"),
    "/office/workspace/costs": t("office.workspace.costs"),
    "/office/workspace/activity": t("office.workspace.activity"),
    "/office/workspace/routing": t("office.workspace.routing"),
    "/office/workspace/settings": t("office.workspace.preferences"),
  } as const;
}

function resolveTitle(pathname: string, titles: Record<string, string>): string | null {
  const exact = titles[pathname];
  if (exact) return exact;
  if (pathname.startsWith("/office/workspace/settings"))
    return titles["/office/workspace/settings"];
  return null;
}

function isDetailPage(pathname: string): boolean {
  return (
    /^\/office\/tasks\/[^/]+$/.test(pathname) ||
    /^\/office\/agents\/[^/]+(?:\/.*)?$/.test(pathname) ||
    /^\/office\/projects\/[^/]+$/.test(pathname) ||
    /^\/office\/routines\/[^/]+$/.test(pathname) ||
    /^\/design\/projects\/[^/]+$/.test(pathname)
  );
}

/**
 * Office topbar. For list pages shows a static title. For detail pages
 * renders a portal target (#office-topbar-slot) that the page component
 * fills with its breadcrumb via OfficeTopbarPortal.
 */
export function OfficeTopbar() {
  const pathname = usePathname();
  const titles = usePageTitles();
  const title = resolveTitle(pathname, titles);
  const detail = isDetailPage(pathname);

  return (
    <div
      data-testid="office-topbar"
      className="flex items-center gap-2 px-4 h-10 border-b border-border bg-background shrink-0"
    >
      {detail ? (
        <div id="office-topbar-slot" className="flex items-center gap-2 flex-1 min-w-0" />
      ) : (
        title && <h1 className="truncate text-sm font-medium text-foreground">{title}</h1>
      )}
    </div>
  );
}
