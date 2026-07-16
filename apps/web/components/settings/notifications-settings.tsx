"use client";

import { useMemo, useReducer, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { IconBell, IconRefresh } from "@tabler/icons-react";
import { Button } from "@kandev/ui/button";
import { Checkbox } from "@kandev/ui/checkbox";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@kandev/ui/hover-card";
import { Separator } from "@kandev/ui/separator";
import { Textarea } from "@kandev/ui/textarea";
import { NotificationSoundSection } from "@/components/settings/notification-sound-section";
import { SettingsPageTemplate } from "@/components/settings/settings-page-template";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@kandev/ui/tooltip";
import { DEFAULT_NOTIFICATION_EVENTS, EVENT_LABELS } from "@/lib/notifications/events";
import type { NotificationProvider } from "@/lib/types/http";
import {
  useNotificationsState,
  useSaveRequest,
  useNotificationsActions,
  useIsDirty,
  type NotificationsState,
  type AppriseFormMode,
} from "@/components/settings/notifications-settings-actions";
import {
  AppriseProviderForm,
  handleTextareaInput,
} from "@/components/settings/apprise-provider-form";

type DesktopNotificationsSectionProps = {
  notificationPermission: NotificationPermission | "unsupported";
  onRequestPermission: () => void;
  onRefreshPermission: () => void;
  onTestNotification: () => void;
};

function DesktopNotificationsSection({
  notificationPermission,
  onRequestPermission,
  onRefreshPermission,
  onTestNotification,
  t,
}: DesktopNotificationsSectionProps & { t: (key: string) => string }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-base font-medium">
            {t("settings.notificationsPage.desktopNotifications")}
          </div>
          <p className="text-sm text-muted-foreground">
            {t("settings.notificationsPage.desktopDesc")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            title={t("settings.notificationsPage.enableNotifications")}
            variant="default"
            size="sm"
            onClick={onRequestPermission}
            disabled={
              notificationPermission === "granted" || notificationPermission === "unsupported"
            }
            className={
              notificationPermission === "granted"
                ? "bg-emerald-500 text-white hover:bg-emerald-500"
                : undefined
            }
          >
            {notificationPermission === "granted"
              ? t("settings.notificationsPage.enabled")
              : t("settings.notificationsPage.enable")}
          </Button>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={onRefreshPermission}>
                  <IconRefresh className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t("settings.notificationsPage.refreshPermission")}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <HoverCard>
            <HoverCardTrigger asChild>
              <Button
                title={t("settings.notificationsPage.sendTest")}
                variant="outline"
                className="cursor-pointer"
                size="icon"
                onClick={() => {
                  void onTestNotification();
                }}
              >
                <IconBell className="h-4 w-4" />
              </Button>
            </HoverCardTrigger>
            <HoverCardContent side="top" className="text-sm">
              {t("settings.notificationsPage.checkOsSettings")}
            </HoverCardContent>
          </HoverCard>
        </div>
      </div>

      {notificationPermission === "denied" && (
        <p className="text-sm text-amber-600">{t("settings.notificationsPage.blocked")}</p>
      )}
      {notificationPermission === "unsupported" && (
        <p className="text-sm text-amber-600">{t("settings.notificationsPage.notSupported")}</p>
      )}
    </div>
  );
}

type NotificationEventsTableProps = {
  tableProviders: NotificationProvider[];
  tableEvents: string[];
  onToggleEvent: (provider: NotificationProvider, eventType: string) => void;
  onTestProvider: (providerId: string) => Promise<void>;
};

function NotificationEventsTable({
  tableProviders,
  tableEvents,
  onToggleEvent,
  onTestProvider,
  t,
}: NotificationEventsTableProps & { t: (key: string) => string }) {
  if (tableProviders.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t("settings.notificationsPage.noProviders")}</p>
    );
  }

  return (
    <div className="overflow-auto rounded-lg border border-muted">
      <table className="min-w-full text-sm">
        <thead className="bg-muted/40">
          <tr>
            <th className="px-4 py-3 text-left font-medium">
              {t("settings.notificationsPage.notificationType")}
            </th>
            {tableProviders.map((provider) => (
              <th key={provider.id} className="px-4 py-3 text-center font-medium">
                <div className="flex items-center justify-center gap-1.5">
                  <span>{provider.name}</span>
                  {provider.type !== "local" && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 cursor-pointer"
                            aria-label={`Send test notification for ${provider.name}`}
                            onClick={() => void onTestProvider(provider.id)}
                          >
                            <IconBell className="h-3.5 w-3.5" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Send test notification</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tableEvents.map((eventType) => {
            const meta = EVENT_LABELS[eventType] ?? {
              title: eventType,
              description: "Notify when this event occurs.",
            };
            return (
              <tr key={eventType} className="border-t border-muted">
                <td className="px-4 py-3">
                  <div className="font-medium">{meta.title}</div>
                  <div className="text-xs text-muted-foreground">{meta.description}</div>
                </td>
                {tableProviders.map((provider) => (
                  <td key={provider.id} className="px-4 py-3 text-center">
                    <div className="flex justify-center">
                      <Checkbox
                        checked={(provider.events ?? []).includes(eventType)}
                        onCheckedChange={() => onToggleEvent(provider, eventType)}
                      />
                    </div>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function AppriseProviderCardActions({
  provider,
  onOpenForm,
  onDeleteProvider,
  onTestProvider,
  t,
}: {
  provider: NotificationProvider;
  onOpenForm: (mode: AppriseFormMode, provider: NotificationProvider) => void;
  onDeleteProvider: (providerId: string) => void;
  onTestProvider: (providerId: string) => Promise<void>;
  t: (key: string) => string;
}) {
  return (
    <div className="flex items-center gap-2">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 cursor-pointer"
              aria-label={`Send test notification for ${provider.name}`}
              onClick={() => void onTestProvider(provider.id)}
            >
              <IconBell className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t("settings.notificationsPage.sendTest")}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <Button
        variant="outline"
        size="sm"
        className="cursor-pointer"
        onClick={() => onOpenForm("edit", provider)}
      >
        {t("settings.notificationsPage.edit")}
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="cursor-pointer"
        onClick={() => onDeleteProvider(provider.id)}
      >
        {t("settings.notificationsPage.remove")}
      </Button>
    </div>
  );
}

function AppriseProviderList({
  providers,
  appriseFormMode,
  activeAppriseId,
  appriseName,
  appriseUrls,
  onNameChange,
  onUrlsChange,
  onAppriseNameEdit,
  onAppriseEdit,
  onOpenForm,
  onCloseForm,
  onDeleteProvider,
  onTestProvider,
  onTextareaInput,
  t,
}: {
  providers: NotificationProvider[];
  appriseFormMode: AppriseFormMode;
  activeAppriseId: string | null;
  appriseName: string;
  appriseUrls: string;
  onNameChange: (value: string) => void;
  onUrlsChange: (value: string) => void;
  onAppriseNameEdit: (providerId: string, value: string) => void;
  onAppriseEdit: (providerId: string, value: string) => void;
  onOpenForm: (mode: AppriseFormMode, provider?: NotificationProvider) => void;
  onCloseForm: () => void;
  onDeleteProvider: (providerId: string) => void;
  onTestProvider: (providerId: string) => Promise<void>;
  onTextareaInput: (event: React.FormEvent<HTMLTextAreaElement>) => void;
  t: (key: string) => string;
}) {
  return (
    <>
      {providers.map((provider) => {
        const isEditing = appriseFormMode === "edit" && activeAppriseId === provider.id;
        return (
          <div key={provider.id} className="rounded-lg border border-muted p-4 space-y-3">
            {isEditing ? (
              <AppriseProviderForm
                mode="edit"
                name={appriseName}
                urls={appriseUrls}
                onNameChange={(value) => {
                  onNameChange(value);
                  onAppriseNameEdit(provider.id, value);
                }}
                onUrlsChange={(value) => {
                  onUrlsChange(value);
                  onAppriseEdit(provider.id, value);
                }}
                onSubmit={onCloseForm}
                onCancel={onCloseForm}
                onInput={onTextareaInput}
                t={t}
              />
            ) : (
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1 flex-1">
                  <div className="font-medium">{provider.name}</div>
                  <div className="text-xs text-muted-foreground">Apprise</div>
                </div>
                <AppriseProviderCardActions
                  provider={provider}
                  onOpenForm={onOpenForm}
                  onDeleteProvider={onDeleteProvider}
                  onTestProvider={onTestProvider}
                  t={t}
                />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

function useNotificationPermission() {
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const [, bumpPermission] = useReducer((value) => value + 1, 0);
  let notificationPermission: NotificationPermission | "unsupported";
  if (!mounted) notificationPermission = "default";
  else if (typeof Notification === "undefined") notificationPermission = "unsupported";
  else notificationPermission = Notification.permission;
  return { notificationPermission, bumpPermission };
}

type ExternalProvidersSectionProps = {
  appriseAvailable: boolean;
  appriseProviders: NotificationProvider[];
  appriseFormMode: AppriseFormMode;
  activeAppriseId: string | null;
  appriseName: string;
  appriseUrls: string;
  showAppriseForm: boolean;
  setAppriseName: (v: string) => void;
  setAppriseUrls: (v: string) => void;
  onAppriseNameEdit: (id: string, v: string) => void;
  onAppriseEdit: (id: string, v: string) => void;
  onOpenForm: (mode: AppriseFormMode, provider?: NotificationProvider) => void;
  onCloseForm: () => void;
  onDeleteProvider: (id: string) => void;
  onTestProvider: (id: string) => Promise<void>;
  onTextareaInput: (e: React.FormEvent<HTMLTextAreaElement>) => void;
  onCreateAppriseProvider: () => Promise<void>;
};

function ExternalProvidersSection({
  appriseAvailable,
  appriseProviders,
  appriseFormMode,
  activeAppriseId,
  appriseName,
  appriseUrls,
  showAppriseForm,
  setAppriseName,
  setAppriseUrls,
  onAppriseNameEdit,
  onAppriseEdit,
  onOpenForm,
  onCloseForm,
  onDeleteProvider,
  onTestProvider,
  onTextareaInput,
  onCreateAppriseProvider,
  t,
}: ExternalProvidersSectionProps & { t: (key: string) => string }) {
  return (
    <div className="space-y-4">
      <div>
        <div className="text-base font-medium">
          {t("settings.notificationsPage.externalProviders")}
        </div>
        <p className="text-sm text-muted-foreground">
          {t("settings.notificationsPage.externalDesc")}
        </p>
      </div>
      {!appriseAvailable && (
        <p className="text-sm text-muted-foreground">
          {t("settings.notificationsPage.appriseNotInstalled")}{" "}
          <a
            className="underline"
            href="https://github.com/caronc/apprise?tab=readme-ov-file#installation"
            target="_blank"
            rel="noreferrer"
          >
            {t("settings.notificationsPage.viewInstructions")}
          </a>
          .
        </p>
      )}
      {appriseProviders.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t("settings.notificationsPage.noAppriseProviders")}
        </p>
      )}
      <AppriseProviderList
        providers={appriseProviders}
        appriseFormMode={appriseFormMode}
        activeAppriseId={activeAppriseId}
        appriseName={appriseName}
        appriseUrls={appriseUrls}
        onNameChange={setAppriseName}
        onUrlsChange={setAppriseUrls}
        onAppriseNameEdit={onAppriseNameEdit}
        onAppriseEdit={onAppriseEdit}
        onOpenForm={onOpenForm}
        onCloseForm={onCloseForm}
        onDeleteProvider={onDeleteProvider}
        onTestProvider={onTestProvider}
        onTextareaInput={onTextareaInput}
        t={t}
      />
      {appriseAvailable && (
        <div className="space-y-3">
          <Button variant="outline" className="cursor-pointer" onClick={() => onOpenForm("create")}>
            {t("settings.notificationsPage.addAppriseProvider")}
          </Button>
          {showAppriseForm && appriseFormMode === "create" && (
            <AppriseProviderForm
              mode="create"
              name={appriseName}
              urls={appriseUrls}
              onNameChange={setAppriseName}
              onUrlsChange={setAppriseUrls}
              onSubmit={async () => {
                await onCreateAppriseProvider();
                onCloseForm();
              }}
              onCancel={onCloseForm}
              onInput={onTextareaInput}
              t={t}
            />
          )}
        </div>
      )}
    </div>
  );
}

function useTableData(state: NotificationsState) {
  const { providers, notificationEvents } = state;
  const tableProviders = useMemo(
    () =>
      [...providers].sort((a, b) => {
        if (a.type === b.type) return a.name.localeCompare(b.name);
        if (a.type === "local") return -1;
        if (b.type === "local") return 1;
        return a.type.localeCompare(b.type);
      }),
    [providers],
  );
  const tableEvents = useMemo(() => {
    if (notificationEvents.length > 0) return notificationEvents;
    const eventSet = new Set<string>();
    for (const provider of providers) {
      for (const event of provider.events ?? []) eventSet.add(event);
    }
    return eventSet.size ? Array.from(eventSet) : DEFAULT_NOTIFICATION_EVENTS;
  }, [notificationEvents, providers]);
  return { tableProviders, tableEvents };
}

function NotificationEventsSection({
  tableProviders,
  tableEvents,
  actions,
  t,
}: {
  tableProviders: NotificationProvider[];
  tableEvents: string[];
  actions: ReturnType<typeof useNotificationsActions>;
  t: (key: string) => string;
}) {
  return (
    <div className="space-y-4">
      <div>
        <div className="text-base font-medium">
          {t("settings.notificationsPage.notificationEvents")}
        </div>
        <p className="text-sm text-muted-foreground">
          {t("settings.notificationsPage.notificationEventsDesc")}
        </p>
      </div>
      {tableProviders.length > 0 && (
        <NotificationEventsTable
          tableProviders={tableProviders}
          tableEvents={tableEvents}
          onToggleEvent={actions.handleToggleEvent}
          onTestProvider={actions.handleTestProvider}
          t={t}
        />
      )}
    </div>
  );
}

export function NotificationsSettings() {
  const { t } = useTranslation();
  const state = useNotificationsState();
  const { notificationPermission, bumpPermission } = useNotificationPermission();
  const saveRequest = useSaveRequest(state);
  const actions = useNotificationsActions(state, bumpPermission);
  const isDirty = useIsDirty(state);
  const { tableProviders, tableEvents } = useTableData(state);
  const {
    providers,
    appriseAvailable,
    appriseName,
    setAppriseName,
    appriseUrls,
    setAppriseUrls,
    showAppriseForm,
    appriseFormMode,
    activeAppriseId,
  } = state;
  const appriseProviders = providers.filter((provider) => provider.type === "apprise");
  const handleSave = async () => {
    try {
      await saveRequest.run();
    } catch (error) {
      console.error("[NotificationsSettings] Failed to save notifications", error);
    }
  };
  return (
    <SettingsPageTemplate
      title={t("settings.notificationsPage.title")}
      description={t("settings.notificationsPage.description")}
      isDirty={isDirty}
      saveStatus={saveRequest.status}
      onSave={handleSave}
    >
      <DesktopNotificationsSection
        notificationPermission={notificationPermission}
        onRequestPermission={actions.handleRequestPermission}
        onRefreshPermission={actions.handleRefreshPermission}
        onTestNotification={actions.handleTestNotification}
        t={t}
      />
      <Separator className="my-4" />
      <NotificationSoundSection />
      <Separator className="my-4" />
      <ExternalProvidersSection
        appriseAvailable={appriseAvailable}
        appriseProviders={appriseProviders}
        appriseFormMode={appriseFormMode}
        activeAppriseId={activeAppriseId}
        appriseName={appriseName}
        appriseUrls={appriseUrls}
        showAppriseForm={showAppriseForm}
        setAppriseName={setAppriseName}
        setAppriseUrls={setAppriseUrls}
        onAppriseNameEdit={actions.handleAppriseNameEdit}
        onAppriseEdit={actions.handleAppriseEdit}
        onOpenForm={actions.openAppriseForm}
        onCloseForm={actions.closeAppriseForm}
        onDeleteProvider={actions.handleDeleteProvider}
        onTestProvider={actions.handleTestProvider}
        onTextareaInput={handleTextareaInput}
        onCreateAppriseProvider={actions.handleCreateAppriseProvider}
        t={t}
      />
      <Separator className="my-4" />
      <NotificationEventsSection
        tableProviders={tableProviders}
        tableEvents={tableEvents}
        actions={actions}
        t={t}
      />
    </SettingsPageTemplate>
  );
}
