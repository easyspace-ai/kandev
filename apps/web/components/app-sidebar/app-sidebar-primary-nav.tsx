"use client";

import { IconHome, IconInbox, IconMessageCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/components/state-provider";
import { useInDesign } from "@/hooks/use-in-design";
import { useInOffice } from "@/hooks/use-in-office";
import { useQuickChatLauncher } from "@/hooks/use-quick-chat-launcher";
import { AppSidebarNavItem } from "./app-sidebar-nav-item";
import { AppSidebarNewTaskItem } from "./app-sidebar-new-task-item";

type AppSidebarPrimaryNavProps = {
  collapsed: boolean;
};

function primaryNavHomeHref(inOffice: boolean, inDesign: boolean): string {
  if (inOffice) return "/office";
  if (inDesign) return "/design";
  return "/";
}

export function AppSidebarPrimaryNav({ collapsed }: AppSidebarPrimaryNavProps) {
  const { t } = useTranslation();
  const workspaceId = useAppStore((s) => s.workspaces.activeId);
  const inboxCount = useAppStore((s) => s.office.inboxCount);
  const inOffice = useInOffice();
  const inDesign = useInDesign();
  const handleOpenQuickChat = useQuickChatLauncher(workspaceId);

  const homeHref = primaryNavHomeHref(inOffice, inDesign);

  return (
    <div className="flex flex-col gap-0.5">
      <AppSidebarNavItem
        icon={IconHome}
        label={t("sidebar.nav.home")}
        href={homeHref}
        collapsed={collapsed}
        exactMatch
      />
      {inOffice && (
        <AppSidebarNavItem
          icon={IconInbox}
          label={t("sidebar.nav.inbox")}
          href="/office/inbox"
          badge={inboxCount}
          collapsed={collapsed}
        />
      )}
      {workspaceId && collapsed && (
        <AppSidebarNavItem
          icon={IconMessageCircle}
          label={t("sidebar.nav.quickChat")}
          onClick={handleOpenQuickChat}
          collapsed={collapsed}
        />
      )}
      <AppSidebarNewTaskItem collapsed={collapsed} />
    </div>
  );
}
