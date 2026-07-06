"use client";

import { useTranslation } from "react-i18next";
import {
  IconBrandGithub,
  IconBrandGitlab,
  IconBrandSentry,
  IconBrandSlack,
  IconHexagon,
  IconPlugConnected,
  IconTicket,
} from "@tabler/icons-react";
import type { Icon as TablerIcon } from "@tabler/icons-react";
import { SettingsGroup, SettingsLeaf } from "./settings-nav-primitives";

const ROOT_HREF = "/settings/integrations";

type IntegrationsGroupProps = {
  pathname: string;
  expanded?: boolean;
  onToggle?: () => void;
};

export function IntegrationsGroup({ pathname, expanded, onToggle }: IntegrationsGroupProps) {
  const { t } = useTranslation();
  const items: Array<{ href: string; label: string; icon: TablerIcon }> = [
    {
      href: `${ROOT_HREF}/github`,
      label: t("settings.navGroups.integrations.github"),
      icon: IconBrandGithub,
    },
    {
      href: `${ROOT_HREF}/gitlab`,
      label: t("settings.navGroups.integrations.gitlab"),
      icon: IconBrandGitlab,
    },
    {
      href: `${ROOT_HREF}/jira`,
      label: t("settings.navGroups.integrations.jira"),
      icon: IconTicket,
    },
    {
      href: `${ROOT_HREF}/linear`,
      label: t("settings.navGroups.integrations.linear"),
      icon: IconHexagon,
    },
    {
      href: `${ROOT_HREF}/sentry`,
      label: t("settings.navGroups.integrations.sentry"),
      icon: IconBrandSentry,
    },
    {
      href: `${ROOT_HREF}/slack`,
      label: t("settings.navGroups.integrations.slack"),
      icon: IconBrandSlack,
    },
  ];

  return (
    <SettingsGroup
      label={t("settings.navGroups.integrations.label")}
      icon={IconPlugConnected}
      href={ROOT_HREF}
      isActive={pathname === ROOT_HREF}
      expanded={expanded}
      onToggle={onToggle}
    >
      {items.map(({ href, label, icon }) => (
        <SettingsLeaf
          key={href}
          href={href}
          label={label}
          icon={icon}
          isActive={pathname === href}
          depth={1}
        />
      ))}
    </SettingsGroup>
  );
}
