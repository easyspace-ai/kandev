"use client";

import { forwardRef, useCallback, useState, type ComponentPropsWithoutRef } from "react";
import { useRouter } from "@/lib/routing/client-router";
import {
  IconBriefcase,
  IconCheck,
  IconChevronDown,
  IconLayoutKanban,
  IconPalette,
  IconPlus,
} from "@tabler/icons-react";

const ADD_WORKSPACE_HREF = "/settings/workspace";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@kandev/ui/dropdown-menu";
import { useAppStore } from "@/components/state-provider";
import { useFeature } from "@/hooks/domains/features/use-feature";
import { cn } from "@/lib/utils";
import {
  rememberLastDesignWorkspace,
  rememberLastOfficeWorkspace,
  rememberLastKanbanWorkspace,
  workspaceHomeHref,
} from "./app-sidebar-workspace-navigation";

/**
 * Compact, secondary workspace switcher inlined after the Kandev brand in the
 * sidebar header. Muted by default so the brand stays primary; the active
 * workspace name truncates with a small chevron hinting the dropdown. Only
 * rendered while the sidebar is expanded — the collapsed rail omits it.
 *
 * forwardRef + prop spread so `DropdownMenuTrigger asChild` can wire the trigger
 * (ref, onClick, aria-*, data-state) onto the underlying button.
 */
const WorkspaceTrigger = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<"button"> & { activeName: string; chevronTestId: string }
>(function WorkspaceTrigger({ activeName, chevronTestId, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      data-testid="sidebar-workspace-trigger"
      aria-label="Switch workspace"
      className={cn(
        "group/ws flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-border/70 bg-background px-2.5 text-sm font-medium text-foreground shadow-sm cursor-pointer transition-colors hover:border-border hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        className,
      )}
      {...props}
    >
      <span className="min-w-0 flex-1 truncate text-left sidebar-fade-in">{activeName}</span>
      <IconChevronDown
        data-testid={chevronTestId}
        className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover/ws:text-foreground/80"
      />
    </button>
  );
});

type WorkspaceType = "kanban" | "office" | "design";

type WorkspaceItem = {
  id: string;
  name: string;
  office_workflow_id?: string | null;
  design_workflow_id?: string | null;
};

type WorkspacePickerProps = {
  triggerClassName?: string;
  contentClassName?: string;
  contentAlign?: "start" | "center" | "end";
  triggerTestId?: string;
  chevronTestId?: string;
  modal?: boolean;
  onActionComplete?: () => void;
};

function workspaceType(workspace: WorkspaceItem | undefined): WorkspaceType {
  if (workspace?.office_workflow_id) return "office";
  if (workspace?.design_workflow_id) return "design";
  return "kanban";
}

function workspaceTypeLabel(type: WorkspaceType) {
  if (type === "office") return "Office";
  if (type === "design") return "Design";
  return "Kanban";
}

function WorkspaceTypeIcon({ type, className }: { type: WorkspaceType; className: string }) {
  if (type === "office") {
    return <IconBriefcase className={className} />;
  }
  if (type === "design") {
    return <IconPalette className={className} />;
  }
  return <IconLayoutKanban className={className} />;
}

function workspaceHomePath(type: WorkspaceType): string {
  if (type === "office") return "/office";
  if (type === "design") return "/design";
  return "/";
}

function WorkspacePickerMenuContent({
  workspaces,
  activeId,
  officeEnabled,
  designEnabled,
  onSelect,
  onNavigate,
}: {
  workspaces: WorkspaceItem[];
  activeId: string | null;
  officeEnabled: boolean;
  designEnabled: boolean;
  onSelect: (workspace: WorkspaceItem) => void;
  onNavigate: (href: string) => void;
}) {
  const showTypedWorkspaceActions = officeEnabled || designEnabled;

  return (
    <>
      {workspaces.length === 0 ? (
        <DropdownMenuItem disabled>No workspaces</DropdownMenuItem>
      ) : (
        workspaces.map((ws) => {
          const type = workspaceType(ws);
          return (
            <DropdownMenuItem
              key={ws.id}
              data-testid={`sidebar-workspace-item-${ws.id}`}
              onSelect={() => onSelect(ws)}
              className="cursor-pointer gap-2"
            >
              <WorkspaceTypeIcon
                type={type}
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              />
              <span className="min-w-0 flex-1 truncate">{ws.name}</span>
              <span className="shrink-0 rounded border border-border/60 px-1.5 py-0.5 text-[10px] font-medium leading-none text-muted-foreground">
                {workspaceTypeLabel(type)}
              </span>
              {ws.id === activeId && <IconCheck className="h-3.5 w-3.5 shrink-0" />}
            </DropdownMenuItem>
          );
        })
      )}
      <DropdownMenuSeparator />
      {showTypedWorkspaceActions ? (
        <>
          <DropdownMenuItem
            className="cursor-pointer gap-2"
            onSelect={() => onNavigate(ADD_WORKSPACE_HREF)}
          >
            <IconLayoutKanban className="h-3.5 w-3.5" />
            <span>New kanban workspace</span>
          </DropdownMenuItem>
          {officeEnabled ? (
            <DropdownMenuItem
              className="cursor-pointer gap-2"
              onSelect={() => onNavigate("/office/setup?mode=new")}
            >
              <IconBriefcase className="h-3.5 w-3.5" />
              <span>New office workspace</span>
            </DropdownMenuItem>
          ) : null}
          {designEnabled ? (
            <DropdownMenuItem
              className="cursor-pointer gap-2"
              onSelect={() => onNavigate("/design/setup?mode=new")}
            >
              <IconPalette className="h-3.5 w-3.5" />
              <span>New design workspace</span>
            </DropdownMenuItem>
          ) : null}
        </>
      ) : (
        <DropdownMenuItem
          className="cursor-pointer gap-2"
          onSelect={() => onNavigate(ADD_WORKSPACE_HREF)}
        >
          <IconPlus className="h-3.5 w-3.5" />
          <span>Add workspace</span>
        </DropdownMenuItem>
      )}
    </>
  );
}

function rememberSelectedWorkspace(workspace: WorkspaceItem) {
  if (workspaceType(workspace) === "office") {
    rememberLastOfficeWorkspace(workspace);
  } else {
    rememberLastKanbanWorkspace(workspace);
  }
}

export function AppSidebarWorkspacePicker({
  triggerClassName,
  contentClassName,
  contentAlign = "start",
  triggerTestId = "sidebar-workspace-trigger",
  chevronTestId = "sidebar-workspace-trigger-chevron",
  modal = true,
  onActionComplete,
}: WorkspacePickerProps = {}) {
  const router = useRouter();
  const officeEnabled = useFeature("office");
  const designEnabled = useFeature("design");
  const workspaces = useAppStore((s) => s.workspaces);
  const setActiveWorkspace = useAppStore((s) => s.setActiveWorkspace);
  const [open, setOpen] = useState(false);

  const activeWorkspace = workspaces.items.find((w) => w.id === workspaces.activeId);
  const activeId = activeWorkspace?.id ?? null;
  const activeName = activeWorkspace?.name ?? "Workspace";
  const surfaceRoutingEnabled = officeEnabled || designEnabled;

  const handleSelect = useCallback(
    (workspace: WorkspaceItem) => {
      const { id } = workspace;
      if (id === activeId) {
        if (officeEnabled && workspaceType(workspace) === "kanban") {
          rememberSelectedWorkspace(workspace);
          router.push(workspaceHomeHref(workspace));
        }
        setOpen(false);
        onActionComplete?.();
        return;
      }
      const type = workspaceType(workspace);
      const activeType = workspaceType(activeWorkspace);
      if (activeType === "office" && type !== "office") {
        rememberLastOfficeWorkspace(activeWorkspace);
      }
      if (activeType === "design" && type !== "design") {
        rememberLastDesignWorkspace(activeWorkspace);
      }
      if (type === "office") {
        rememberLastOfficeWorkspace(workspace);
      }
      if (type === "design") {
        rememberLastDesignWorkspace(workspace);
      }
      rememberLastKanbanWorkspace(workspace);
      setActiveWorkspace(id);
      if (surfaceRoutingEnabled) {
        router.push(`${workspaceHomePath(type)}?workspaceId=${id}`);
      }
      setOpen(false);
      onActionComplete?.();
    },
    [
      activeId,
      activeWorkspace,
      router,
      setActiveWorkspace,
      surfaceRoutingEnabled,
      onActionComplete,
    ],
  );
  const handleNavigate = useCallback(
    (href: string) => {
      router.push(href);
      onActionComplete?.();
    },
    [router, onActionComplete],
  );

  return (
    <DropdownMenu modal={modal} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <WorkspaceTrigger
          activeName={activeName}
          chevronTestId={chevronTestId}
          data-testid={triggerTestId}
          className={triggerClassName}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={contentAlign} className={cn("w-72", contentClassName)}>
        <WorkspacePickerMenuContent
          workspaces={workspaces.items}
          activeId={activeId}
          officeEnabled={officeEnabled}
          designEnabled={designEnabled}
          onSelect={handleSelect}
          onNavigate={handleNavigate}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
