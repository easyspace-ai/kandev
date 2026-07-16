import {
  IconArchive,
  IconBell,
  IconCommand,
  IconCode,
  IconPalette,
  IconTerminal2,
} from "@tabler/icons-react";
import type { Icon as TablerIcon } from "@tabler/icons-react";
import type { TFunction } from "i18next";

export type GeneralNavItem = {
  href: string;
  label: string;
  description: string;
  icon: TablerIcon;
};

export function getGeneralNavItems(t: TFunction): GeneralNavItem[] {
  return [
    {
      href: "/settings/general/appearance",
      label: t("settings.general.nav.appearance.label"),
      description: t("settings.general.nav.appearance.description"),
      icon: IconPalette,
    },
    {
      href: "/settings/general/terminal",
      label: t("settings.general.nav.terminal.label"),
      description: t("settings.general.nav.terminal.description"),
      icon: IconTerminal2,
    },
    {
      href: "/settings/general/notifications",
      label: t("settings.general.nav.notifications.label"),
      description: t("settings.general.nav.notifications.description"),
      icon: IconBell,
    },
    {
      href: "/settings/general/editors",
      label: t("settings.general.nav.editors.label"),
      description: t("settings.general.nav.editors.description"),
      icon: IconCode,
    },
    {
      href: "/settings/general/keyboard-shortcuts",
      label: t("settings.general.nav.keyboardShortcuts.label"),
      description: t("settings.general.nav.keyboardShortcuts.description"),
      icon: IconCommand,
    },
    {
      href: "/settings/general/task-actions",
      label: t("settings.general.nav.taskActions.label"),
      description: t("settings.general.nav.taskActions.description"),
      icon: IconArchive,
    },
  ];
}
