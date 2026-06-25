"use client";

import { useState } from "react";
import { useRouter } from "@/lib/routing/client-router";
import { useTranslation } from "react-i18next";
import {
  IconBuildings,
  IconChartBar,
  IconLayoutKanban,
  IconPalette,
  IconSettings,
  IconSparkles,
  IconStethoscope,
} from "@tabler/icons-react";
import type { Icon as TablerIcon } from "@tabler/icons-react";
import { Button } from "@kandev/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@kandev/ui/tooltip";
import { ImproveKandevDialog } from "@/components/improve-kandev-dialog";
import { ReleaseNotesDialog } from "@/components/release-notes/release-notes-dialog";
import { useAppStore } from "@/components/state-provider";
import { useInDesign } from "@/hooks/use-in-design";
import { useFeature } from "@/hooks/domains/features/use-feature";
import { useReleaseNotes } from "@/hooks/use-release-notes";
import { ThemeToggle } from "@/components/theme-toggle";
import { linkToTask } from "@/lib/links";
import { cn } from "@/lib/utils";
import {
  isOfficeWorkspace,
  rememberLastDesignWorkspace,
  rememberLastOfficeWorkspace,
  rememberLastKanbanWorkspace,
  resolveLastDesignWorkspace,
  resolveLastOfficeWorkspace,
  resolveLastKanbanWorkspace,
  workspaceHomeHref,
} from "./app-sidebar-workspace-navigation";
import type { Workspace } from "@/lib/types/http";

type AppSidebarFooterProps = {
  collapsed: boolean;
};

type FooterIconButtonProps = {
  icon: TablerIcon;
  label: string;
  collapsed: boolean;
  onClick?: () => void;
  badge?: boolean;
  testId?: string;
  active?: boolean;
};

function FooterIconButton({
  icon: Icon,
  label,
  collapsed,
  onClick,
  badge,
  testId,
  active,
}: FooterIconButtonProps) {
  const buttonProps = {
    variant: "ghost" as const,
    size: "icon" as const,
    className: "h-7 w-7 cursor-pointer relative",
  };

  const content = (
    <>
      <Icon
        className={cn(
          "h-3.5 w-3.5 transition-transform duration-300",
          active && "rotate-180 text-foreground",
        )}
      />
      {badge && (
        <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary border border-background" />
      )}
    </>
  );

  const trigger = (
    <Button
      type="button"
      onClick={onClick}
      {...buttonProps}
      aria-label={label}
      aria-pressed={active}
      data-testid={testId}
    >
      {content}
    </Button>
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      <TooltipContent side={collapsed ? "right" : "top"}>{label}</TooltipContent>
    </Tooltip>
  );
}

function resolveOfficeSurfaceHref(
  activeIsOffice: boolean,
  targetOfficeWorkspace: Workspace | undefined,
  targetKanbanWorkspace: Workspace | undefined,
): string {
  if (!activeIsOffice && !targetOfficeWorkspace) {
    return "/office/setup?mode=new";
  }
  return workspaceHomeHref(
    activeIsOffice ? (targetKanbanWorkspace ?? undefined) : (targetOfficeWorkspace ?? undefined),
  );
}

function resolveDesignSurfaceHref(
  inDesign: boolean,
  targetKanbanWorkspace: Workspace | undefined,
  targetDesignWorkspace: Workspace | undefined,
): string {
  if (inDesign) {
    return workspaceHomeHref(targetKanbanWorkspace ?? undefined);
  }
  if (targetDesignWorkspace) {
    return workspaceHomeHref(targetDesignWorkspace);
  }
  return "/design/setup?mode=new";
}

function OfficeSurfaceToggleButton({
  activeIsOffice,
  targetOfficeWorkspace,
  targetKanbanWorkspace,
  activeWorkspace,
  collapsed,
  onNavigate,
}: {
  activeIsOffice: boolean;
  targetOfficeWorkspace: Workspace | undefined;
  targetKanbanWorkspace: Workspace | undefined;
  activeWorkspace: Workspace | undefined;
  collapsed: boolean;
  onNavigate: (href: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <FooterIconButton
      icon={activeIsOffice ? IconLayoutKanban : IconBuildings}
      label={activeIsOffice ? t("sidebar.nav.kanban") : t("sidebar.nav.office")}
      collapsed={collapsed}
      onClick={() => {
        if (!activeIsOffice) rememberLastKanbanWorkspace(activeWorkspace);
        if (activeIsOffice) rememberLastOfficeWorkspace(activeWorkspace);
        onNavigate(
          resolveOfficeSurfaceHref(activeIsOffice, targetOfficeWorkspace, targetKanbanWorkspace),
        );
      }}
      testId={activeIsOffice ? "sidebar-kanban-button" : "sidebar-office-button"}
    />
  );
}

function DesignSurfaceToggleButton({
  inDesign,
  targetKanbanWorkspace,
  targetDesignWorkspace,
  activeWorkspace,
  collapsed,
  onNavigate,
}: {
  inDesign: boolean;
  targetKanbanWorkspace: Workspace | undefined;
  targetDesignWorkspace: Workspace | undefined;
  activeWorkspace: Workspace | undefined;
  collapsed: boolean;
  onNavigate: (href: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <FooterIconButton
      icon={inDesign ? IconLayoutKanban : IconPalette}
      label={inDesign ? t("sidebar.nav.kanban") : "Design"}
      collapsed={collapsed}
      onClick={() => {
        if (inDesign) rememberLastDesignWorkspace(activeWorkspace);
        else rememberLastKanbanWorkspace(activeWorkspace);
        onNavigate(
          resolveDesignSurfaceHref(inDesign, targetKanbanWorkspace, targetDesignWorkspace),
        );
      }}
      testId={inDesign ? "sidebar-kanban-from-design-button" : "sidebar-design-button"}
    />
  );
}

export function AppSidebarFooter({ collapsed }: AppSidebarFooterProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const workspaces = useAppStore((s) => s.workspaces);
  const workspaceId = workspaces.activeId;
  const activeWorkspace = workspaces.items.find((workspace) => workspace.id === workspaceId);
  const activeIsOffice = isOfficeWorkspace(activeWorkspace);
  const targetOfficeWorkspace = resolveLastOfficeWorkspace(workspaces.items);
  const targetKanbanWorkspace = resolveLastKanbanWorkspace(workspaces.items);
  const targetDesignWorkspace = resolveLastDesignWorkspace(workspaces.items);
  const settingsMode = useAppStore((s) => s.appSidebar.settingsMode);
  const toggleSettingsMode = useAppStore((s) => s.toggleAppSidebarSettingsMode);
  const officeEnabled = useFeature("office");
  const designEnabled = useFeature("design");
  const inDesign = useInDesign();
  const releaseNotes = useReleaseNotes();
  const [improveOpen, setImproveOpen] = useState(false);

  return (
    <div
      className={cn(
        "flex items-center border-t border-border shrink-0",
        collapsed ? "flex-col gap-1 justify-center px-1 py-1.5" : "px-2 py-1.5 gap-1 flex-wrap",
      )}
    >
      <FooterIconButton
        icon={IconSettings}
        label={settingsMode ? t("sidebar.nav.closeSettings") : t("sidebar.nav.settings")}
        collapsed={collapsed}
        onClick={toggleSettingsMode}
        active={settingsMode}
        testId="sidebar-settings-gear"
      />
      <FooterIconButton
        icon={IconChartBar}
        label={t("sidebar.nav.stats")}
        collapsed={collapsed}
        onClick={() => router.push("/stats")}
        testId="sidebar-stats-button"
      />
      <FooterIconButton
        icon={IconStethoscope}
        label={t("sidebar.nav.improveKandev")}
        collapsed={collapsed}
        onClick={() => setImproveOpen(true)}
        testId="sidebar-improve-kandev-button"
      />
      {releaseNotes.showTopbarButton && (
        <FooterIconButton
          icon={IconSparkles}
          label={t("sidebar.nav.whatsNew")}
          collapsed={collapsed}
          onClick={releaseNotes.openDialog}
          badge={releaseNotes.hasUnseen}
          testId="sidebar-release-notes-button"
        />
      )}
      {officeEnabled && (
        <OfficeSurfaceToggleButton
          activeIsOffice={activeIsOffice}
          targetOfficeWorkspace={targetOfficeWorkspace}
          targetKanbanWorkspace={targetKanbanWorkspace}
          activeWorkspace={activeWorkspace}
          collapsed={collapsed}
          onNavigate={(href) => router.push(href)}
        />
      )}
      {designEnabled && (
        <DesignSurfaceToggleButton
          inDesign={inDesign}
          targetKanbanWorkspace={targetKanbanWorkspace}
          targetDesignWorkspace={targetDesignWorkspace}
          activeWorkspace={activeWorkspace}
          collapsed={collapsed}
          onNavigate={(href) => router.push(href)}
        />
      )}
      <ThemeToggle />
      <ImproveKandevDialog
        open={improveOpen}
        onOpenChange={setImproveOpen}
        workspaceId={workspaceId ?? null}
        onSuccess={(task) => router.push(linkToTask(task.id))}
      />
      {releaseNotes.hasNotes && (
        <ReleaseNotesDialog
          open={releaseNotes.dialogOpen}
          onOpenChange={releaseNotes.closeDialog}
          entries={releaseNotes.unseenEntries}
          latestVersion={releaseNotes.latestVersion}
        />
      )}
    </div>
  );
}
