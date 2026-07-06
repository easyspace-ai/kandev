"use client";

import { useTranslation } from "react-i18next";
import { IconBoxMultiple, IconRobot } from "@tabler/icons-react";
import { APP_SIDEBAR_SECTION_IDS } from "../app-sidebar-constants";
import { AppSidebarNavItem } from "../app-sidebar-nav-item";
import { AppSidebarSection } from "../app-sidebar-section";

type DesignNavigationSectionProps = {
  collapsed: boolean;
};

export function DesignNavigationSection({ collapsed }: DesignNavigationSectionProps) {
  const { t } = useTranslation();

  return (
    <AppSidebarSection
      id={APP_SIDEBAR_SECTION_IDS.design}
      label="DESIGN"
      collapsed={collapsed}
      icon={IconBoxMultiple}
      defaultExpanded
    >
      <AppSidebarNavItem
        icon={IconBoxMultiple}
        label={t("sidebar.sections.projects")}
        href="/design"
        collapsed={collapsed}
        exactMatch
      />
      <AppSidebarNavItem
        icon={IconRobot}
        label="Agents"
        href="/design/agents"
        collapsed={collapsed}
      />
    </AppSidebarSection>
  );
}
