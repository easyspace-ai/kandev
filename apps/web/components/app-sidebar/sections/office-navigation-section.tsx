"use client";

import { useTranslation } from "react-i18next";
import {
  IconBoxMultiple,
  IconCircleDot,
  IconCurrencyDollar,
  IconHistory,
  IconRepeat,
  IconRoute,
  IconSettings,
} from "@tabler/icons-react";
import { useAppStore } from "@/components/state-provider";
import { APP_SIDEBAR_SECTION_IDS } from "../app-sidebar-constants";
import { AppSidebarNavItem } from "../app-sidebar-nav-item";
import { AppSidebarSection } from "../app-sidebar-section";

type OfficeNavigationSectionProps = {
  collapsed: boolean;
  section?: "all" | "work" | "office";
};

export function OfficeNavigationSection({
  collapsed,
  section = "all",
}: OfficeNavigationSectionProps) {
  const { t } = useTranslation();
  const dashboard = useAppStore((s) => s.office.dashboard);
  const taskCount = dashboard?.task_count ?? 0;
  const routineCount = dashboard?.routine_count ?? 0;
  const skillCount = dashboard?.skill_count ?? 0;

  const workItems = [
    { icon: IconCircleDot, label: t("office.tasks"), href: "/office/tasks" },
    { icon: IconRepeat, label: t("office.routines"), href: "/office/routines" },
  ] as const;

  const workspaceItems = [
    {
      icon: IconBoxMultiple,
      label: t("office.workspace.skills"),
      href: "/office/workspace/skills",
    },
    {
      icon: IconCurrencyDollar,
      label: t("office.workspace.costs"),
      href: "/office/workspace/costs",
    },
    {
      icon: IconHistory,
      label: t("office.workspace.activity"),
      href: "/office/workspace/activity",
    },
    { icon: IconRoute, label: t("office.workspace.routing"), href: "/office/workspace/routing" },
    {
      icon: IconSettings,
      label: t("common.navigation.settings"),
      href: "/office/workspace/settings",
    },
  ] as const;

  return (
    <>
      {(section === "all" || section === "work") && (
        <AppSidebarSection
          id={APP_SIDEBAR_SECTION_IDS.officeWork}
          label={t("sidebar.sections.work")}
          collapsed={collapsed}
          icon={IconCircleDot}
          defaultExpanded
        >
          {workItems.map((item) => (
            <AppSidebarNavItem
              key={item.href}
              icon={item.icon}
              label={item.label}
              href={item.href}
              badge={getWorkBadge(item.href, taskCount, routineCount)}
              collapsed={collapsed}
            />
          ))}
        </AppSidebarSection>
      )}
      {(section === "all" || section === "office") && (
        <AppSidebarSection
          id={APP_SIDEBAR_SECTION_IDS.officeWorkspace}
          label={t("sidebar.sections.office")}
          collapsed={collapsed}
          icon={IconSettings}
          defaultExpanded
        >
          {workspaceItems.map((item) => (
            <AppSidebarNavItem
              key={item.href}
              icon={item.icon}
              label={item.label}
              href={item.href}
              badge={getWorkspaceBadge(item.href, skillCount)}
              badgeVariant={item.href === "/office/workspace/skills" ? "muted" : "primary"}
              collapsed={collapsed}
            />
          ))}
        </AppSidebarSection>
      )}
    </>
  );
}

function getWorkBadge(href: string, taskCount: number, routineCount: number): number | undefined {
  if (href === "/office/tasks" && taskCount > 0) return taskCount;
  if (href === "/office/routines" && routineCount > 0) return routineCount;
  return undefined;
}

function getWorkspaceBadge(href: string, skillCount: number): number | undefined {
  if (href === "/office/workspace/skills" && skillCount > 0) return skillCount;
  return undefined;
}
