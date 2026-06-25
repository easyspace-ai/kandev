"use client";

import { IconSettings } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { getGeneralNavItems } from "@/components/settings/general-nav";
import { SettingsGroup, SettingsLeaf } from "./settings-nav-primitives";

const GENERAL_HREF = "/settings/general";

type GeneralGroupProps = {
  pathname: string;
  expanded?: boolean;
  onToggle?: () => void;
};

export function GeneralGroup({ pathname, expanded, onToggle }: GeneralGroupProps) {
  const { t } = useTranslation();
  const navItems = getGeneralNavItems(t);

  return (
    <SettingsGroup
      label={t("settings.sidebar.general")}
      icon={IconSettings}
      href={GENERAL_HREF}
      isActive={pathname === GENERAL_HREF}
      expanded={expanded}
      onToggle={onToggle}
    >
      {navItems.map(({ href, label, icon }) => (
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
