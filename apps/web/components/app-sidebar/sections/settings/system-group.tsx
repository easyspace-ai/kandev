"use client";

import { useTranslation } from "react-i18next";
import {
  IconActivity,
  IconArchive,
  IconDatabase,
  IconFileText,
  IconFlask,
  IconInfoCircle,
  IconRefresh,
  IconScale,
  IconServerCog,
} from "@tabler/icons-react";
import type { Icon as TablerIcon } from "@tabler/icons-react";
import { SettingsGroup, SettingsLeaf } from "./settings-nav-primitives";

const ROOT_HREF = "/settings/system";
const DEFAULT_HREF = `${ROOT_HREF}/status`;

type SystemGroupProps = {
  pathname: string;
  expanded?: boolean;
  onToggle?: () => void;
};

export function SystemGroup({ pathname, expanded, onToggle }: SystemGroupProps) {
  const { t } = useTranslation();
  const items: Array<{ href: string; label: string; icon: TablerIcon }> = [
    {
      href: `${ROOT_HREF}/status`,
      label: t("settings.navGroups.system.status"),
      icon: IconActivity,
    },
    {
      href: `${ROOT_HREF}/feature-toggles`,
      label: t("settings.navGroups.system.featureToggles"),
      icon: IconFlask,
    },
    {
      href: `${ROOT_HREF}/database`,
      label: t("settings.navGroups.system.database"),
      icon: IconDatabase,
    },
    {
      href: `${ROOT_HREF}/backups`,
      label: t("settings.navGroups.system.backups"),
      icon: IconArchive,
    },
    { href: `${ROOT_HREF}/logs`, label: t("settings.navGroups.system.logs"), icon: IconFileText },
    {
      href: `${ROOT_HREF}/updates`,
      label: t("settings.navGroups.system.updates"),
      icon: IconRefresh,
    },
    {
      href: `${ROOT_HREF}/about`,
      label: t("settings.navGroups.system.about"),
      icon: IconInfoCircle,
    },
    {
      href: `${ROOT_HREF}/licenses`,
      label: t("settings.navGroups.system.licenses"),
      icon: IconScale,
    },
  ];

  return (
    <SettingsGroup
      label={t("settings.navGroups.system.label")}
      icon={IconServerCog}
      href={DEFAULT_HREF}
      isActive={pathname.startsWith(ROOT_HREF)}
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
