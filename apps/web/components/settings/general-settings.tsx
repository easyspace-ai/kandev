"use client";

import { useState } from "react";
import Link from "@/components/routing/app-link";
import { useTheme } from "@/components/theme/app-theme";
import {
  IconActivity,
  IconCommand,
  IconPalette,
  IconKeyboard,
  IconGitBranch,
  IconArchive,
} from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@kandev/ui/card";
import { Label } from "@kandev/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kandev/ui/select";
import { Separator } from "@kandev/ui/separator";
import { SettingsSection } from "@/components/settings/settings-section";
import { KeyboardShortcutsCard } from "@/components/settings/keyboard-shortcuts-card";
import { SystemMetricsSettingsCard } from "@/components/settings/system-metrics-settings-card";
import { getGeneralNavItems } from "@/components/settings/general-nav";
import { useAppStore, useAppStoreApi } from "@/components/state-provider";
import { updateUserSettings } from "@/lib/api";
import { syncI18nLanguage } from "@/lib/i18n";
import type { Theme } from "@/lib/settings/types";
import { ArchiveConfirmationSettings } from "@/components/settings/archive-confirmation-settings";
import type { UiLanguage } from "@/lib/types/http-user-settings";
import { useTranslation } from "react-i18next";

function ThemeSettingsCard() {
  const { t } = useTranslation();
  const { theme: currentTheme, setTheme } = useTheme();
  const themeValue = currentTheme ?? "system";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("settings.general.appearance.theme.title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <Select value={themeValue} onValueChange={(value) => setTheme(value as Theme)}>
            <SelectTrigger id="theme">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="system">
                {t("settings.general.appearance.theme.system")}
              </SelectItem>
              <SelectItem value="light">{t("settings.general.appearance.theme.light")}</SelectItem>
              <SelectItem value="dark">{t("settings.general.appearance.theme.dark")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}

function LanguageSettingsCard() {
  const { t } = useTranslation();
  const userSettings = useAppStore((state) => state.userSettings);
  const setUserSettings = useAppStore((state) => state.setUserSettings);
  const storeApi = useAppStoreApi();
  const [isSaving, setIsSaving] = useState(false);

  const handleChange = async (value: UiLanguage) => {
    if (isSaving || value === userSettings.uiLanguage) return;
    setIsSaving(true);
    const current = storeApi.getState().userSettings;
    const previous = current.uiLanguage;
    try {
      setUserSettings({ ...current, uiLanguage: value });
      syncI18nLanguage(value);
      await updateUserSettings({
        workspace_id: current.workspaceId || "",
        repository_ids: current.repositoryIds || [],
        ui_language: value,
      });
    } catch {
      setUserSettings({ ...storeApi.getState().userSettings, uiLanguage: previous });
      syncI18nLanguage(previous);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {t("settings.general.appearance.language.title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <Label htmlFor="ui-language">{t("settings.general.appearance.language.label")}</Label>
          <Select
            value={userSettings.uiLanguage}
            onValueChange={(value) => void handleChange(value as UiLanguage)}
            disabled={isSaving}
          >
            <SelectTrigger
              id="ui-language"
              data-testid="ui-language-select"
              className="cursor-pointer"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">{t("settings.general.appearance.language.en")}</SelectItem>
              <SelectItem value="zh-CN">
                {t("settings.general.appearance.language.zhCN")}
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t("settings.general.appearance.language.description")}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function ChatSubmitKeyCard() {
  const { t } = useTranslation();
  const userSettings = useAppStore((state) => state.userSettings);
  const setUserSettings = useAppStore((state) => state.setUserSettings);
  const [isSavingSubmitKey, setIsSavingSubmitKey] = useState(false);

  const handleChatSubmitKeyChange = async (value: "enter" | "cmd_enter") => {
    if (isSavingSubmitKey) return;
    setIsSavingSubmitKey(true);
    const previousValue = userSettings.chatSubmitKey;
    try {
      setUserSettings({ ...userSettings, chatSubmitKey: value });
      await updateUserSettings({
        workspace_id: userSettings.workspaceId || "",
        repository_ids: userSettings.repositoryIds || [],
        chat_submit_key: value,
      });
    } catch {
      setUserSettings({ ...userSettings, chatSubmitKey: previousValue });
    } finally {
      setIsSavingSubmitKey(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("settings.general.submitShortcut.title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <Label htmlFor="chat-submit-key">
            {t("settings.general.submitShortcut.chatSubmitKey")}
          </Label>
          <Select
            value={userSettings.chatSubmitKey}
            onValueChange={(value) => handleChatSubmitKeyChange(value as "enter" | "cmd_enter")}
            disabled={isSavingSubmitKey}
          >
            <SelectTrigger id="chat-submit-key">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cmd_enter">
                {t("settings.general.submitShortcut.cmdEnter")}
              </SelectItem>
              <SelectItem value="enter">{t("settings.general.submitShortcut.enter")}</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {userSettings.chatSubmitKey === "cmd_enter"
              ? t("settings.general.submitShortcut.cmdEnterHint")
              : t("settings.general.submitShortcut.enterHint")}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function ChangesPanelLayoutCard() {
  const { t } = useTranslation();
  const userSettings = useAppStore((state) => state.userSettings);
  const setUserSettings = useAppStore((state) => state.setUserSettings);
  const storeApi = useAppStoreApi();
  const [isSaving, setIsSaving] = useState(false);

  const handleChange = async (value: "flat" | "tree") => {
    if (isSaving) return;
    setIsSaving(true);
    const current = storeApi.getState().userSettings;
    const previous = current.changesPanelLayout;
    try {
      setUserSettings({ ...current, changesPanelLayout: value });
      await updateUserSettings({
        workspace_id: current.workspaceId || "",
        repository_ids: current.repositoryIds || [],
        changes_panel_layout: value,
      });
    } catch {
      setUserSettings({ ...storeApi.getState().userSettings, changesPanelLayout: previous });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {t("settings.general.appearance.changesPanel.title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <Label htmlFor="changes-panel-layout">
            {t("settings.general.appearance.changesPanel.fileListLabel")}
          </Label>
          <Select
            value={userSettings.changesPanelLayout}
            onValueChange={(v) => handleChange(v as "flat" | "tree")}
            disabled={isSaving}
          >
            <SelectTrigger
              id="changes-panel-layout"
              data-testid="changes-panel-layout-select"
              className="cursor-pointer"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="flat">
                {t("settings.general.appearance.changesPanel.flat")}
              </SelectItem>
              <SelectItem value="tree">
                {t("settings.general.appearance.changesPanel.tree")}
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {t("settings.general.appearance.changesPanel.help")}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export function GeneralSettings() {
  const { t } = useTranslation();
  const navItems = getGeneralNavItems(t);

  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {navItems.map(({ href, label, description, icon: Icon }) => (
          <Link key={href} href={href} className="cursor-pointer">
            <Card className="h-full transition-colors hover:bg-muted/40">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  {label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function TaskActionsSettings() {
  return (
    <div className="space-y-8">
      <SettingsSection
        icon={<IconArchive className="h-5 w-5" />}
        title="Task Actions"
        description="Configure safeguards for task actions"
      >
        <ArchiveConfirmationSettings />
      </SettingsSection>
    </div>
  );
}

export function AppearanceSettings() {
  const { t } = useTranslation();

  return (
    <div className="space-y-8">
      <SettingsSection
        icon={<IconPalette className="h-5 w-5" />}
        title={t("settings.general.appearance.title")}
        description={t("settings.general.appearance.description")}
      >
        <ThemeSettingsCard />
        <LanguageSettingsCard />
      </SettingsSection>

      <Separator />

      <SettingsSection
        icon={<IconGitBranch className="h-5 w-5" />}
        title={t("settings.general.appearance.changesPanel.sectionTitle")}
        description={t("settings.general.appearance.changesPanel.sectionDescription")}
      >
        <ChangesPanelLayoutCard />
      </SettingsSection>

      <Separator />

      <SettingsSection
        icon={<IconActivity className="h-5 w-5" />}
        title={t("settings.general.appearance.resourceMetrics.title")}
        description={t("settings.general.appearance.resourceMetrics.sectionDescription")}
      >
        <SystemMetricsSettingsCard />
      </SettingsSection>
    </div>
  );
}

export function KeyboardShortcutsSettings() {
  const { t } = useTranslation();
  return (
    <div className="space-y-8">
      <SettingsSection
        icon={<IconKeyboard className="h-5 w-5" />}
        title={t("settings.general.chatInput.title")}
        description={t("settings.general.chatInput.description")}
      >
        <ChatSubmitKeyCard />
      </SettingsSection>

      <Separator />

      <SettingsSection
        icon={<IconCommand className="h-5 w-5" />}
        title={t("settings.general.keyboardShortcuts.title")}
        description={t("settings.general.keyboardShortcuts.description")}
      >
        <KeyboardShortcutsCard />
      </SettingsSection>
    </div>
  );
}
