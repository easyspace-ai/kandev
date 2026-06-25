"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  IconChevronDown,
  IconChevronRight,
  IconFile,
  IconFolder,
  IconFolderOpen,
  IconLoader2,
  IconRefresh,
} from "@tabler/icons-react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@kandev/ui/resizable";
import { ScrollArea } from "@kandev/ui/scroll-area";
import { Button } from "@kandev/ui/button";
import { PanelBody, PanelHeaderBar, PanelRoot } from "@/components/task/panel-primitives";
import { FileEditorContent } from "@/components/task/file-editor-content";
import {
  expandDesignAncestors,
  getDesignVisibleRows,
  type DesignFileBrowserRow,
} from "@/lib/design/design-file-tree";
import { useDesignProjectAdapter } from "@/hooks/domains/design/use-design-project-adapter";
import { cn } from "@/lib/utils";

function DesignFileTreeChevron({ isDir, isExpanded }: { isDir: boolean; isExpanded: boolean }) {
  if (!isDir) {
    return <span className="inline-block h-3.5 w-3.5 shrink-0" />;
  }
  if (isExpanded) {
    return <IconChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
  }
  return <IconChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
}

function DesignFileTreeNodeIcon({
  isOpening,
  isDir,
  isExpanded,
}: {
  isOpening: boolean;
  isDir: boolean;
  isExpanded: boolean;
}) {
  if (isOpening) {
    return <IconLoader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />;
  }
  if (isDir) {
    if (isExpanded) {
      return <IconFolderOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
    }
    return <IconFolder className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
  }
  return <IconFile className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />;
}

function DesignFileTreeRow({
  row,
  activeFilePath,
  openingPath,
  onToggleExpand,
  onOpenFile,
}: {
  row: DesignFileBrowserRow;
  activeFilePath: string | null;
  openingPath: string | null;
  onToggleExpand: (path: string) => void;
  onOpenFile: (path: string) => void;
}) {
  const isActive = activeFilePath === row.path;
  const isOpening = openingPath === row.path;
  const paddingLeft = `${row.depth * 12 + 8}px`;

  return (
    <button
      type="button"
      className={cn(
        "flex w-full cursor-pointer items-center gap-1 py-0.5 pr-2 text-left text-sm hover:bg-muted/60",
        isActive && "bg-muted",
      )}
      style={{ paddingLeft }}
      onClick={() => {
        if (row.isDir) onToggleExpand(row.path);
        else void onOpenFile(row.path);
      }}
    >
      <DesignFileTreeChevron isDir={row.isDir} isExpanded={row.isExpanded} />
      <DesignFileTreeNodeIcon isOpening={isOpening} isDir={row.isDir} isExpanded={row.isExpanded} />
      <span className="truncate text-xs">{row.node.name}</span>
    </button>
  );
}

function DesignFileTree({
  activeFilePath,
  onOpenFile,
}: {
  activeFilePath: string | null;
  onOpenFile: (path: string) => void;
}) {
  const { fileTree, filesLoading, filesError, refreshFiles, project } = useDesignProjectAdapter();
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  const [openingPath, setOpeningPath] = useState<string | null>(null);

  useEffect(() => {
    if (!activeFilePath) return;
    setExpandedPaths((prev) => expandDesignAncestors(activeFilePath, prev));
  }, [activeFilePath]);

  const visibleRows = useMemo(
    () => (fileTree ? getDesignVisibleRows(fileTree, expandedPaths) : []),
    [fileTree, expandedPaths],
  );

  const toggleExpand = useCallback((path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const handleOpenFile = useCallback(
    async (path: string) => {
      setOpeningPath(path);
      try {
        await onOpenFile(path);
      } finally {
        setOpeningPath(null);
      }
    },
    [onOpenFile],
  );

  if (filesLoading) {
    return (
      <div className="flex items-center gap-2 p-3 text-xs text-muted-foreground">
        <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
        Loading files…
      </div>
    );
  }

  if (filesError) {
    return (
      <div className="p-3 text-xs text-destructive">
        {filesError}
        <button
          type="button"
          className="ml-2 cursor-pointer underline"
          onClick={() => void refreshFiles()}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!fileTree || visibleRows.length === 0) {
    return <p className="p-3 text-xs text-muted-foreground">No files yet.</p>;
  }

  return (
    <div className="pb-2">
      <PanelHeaderBar className="border-b border-border px-2">
        <span className="truncate text-xs text-muted-foreground">
          {project?.name ?? "Project files"}
        </span>
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 cursor-pointer p-0"
          title="Refresh files"
          onClick={() => void refreshFiles()}
        >
          <IconRefresh className="h-3.5 w-3.5" />
        </Button>
      </PanelHeaderBar>
      {visibleRows.map((row) => (
        <DesignFileTreeRow
          key={row.path}
          row={row}
          activeFilePath={activeFilePath}
          openingPath={openingPath}
          onToggleExpand={toggleExpand}
          onOpenFile={handleOpenFile}
        />
      ))}
    </div>
  );
}

function DesignFileEditor() {
  const { openFile, updateFileContent, saveActiveFile } = useDesignProjectAdapter();

  if (!openFile) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
        Select a file to edit
      </div>
    );
  }

  return (
    <FileEditorContent
      path={openFile.path}
      content={openFile.content}
      originalContent={openFile.originalContent}
      isDirty={openFile.isDirty}
      isSaving={openFile.isSaving}
      onChange={updateFileContent}
      onSave={() => void saveActiveFile()}
    />
  );
}

/** Design workspace files panel — mirrors FilesPanel layout with design API adapter. */
export const DesignFilesPanel = memo(function DesignFilesPanel() {
  const { activeFilePath, openFileByPath } = useDesignProjectAdapter();

  const fileTreePane = (
    <PanelRoot className="h-full min-h-0" data-testid="design-files-panel">
      <PanelBody padding={false}>
        <ScrollArea className="h-full">
          <DesignFileTree activeFilePath={activeFilePath} onOpenFile={openFileByPath} />
        </ScrollArea>
      </PanelBody>
    </PanelRoot>
  );

  if (!activeFilePath) {
    return fileTreePane;
  }

  return (
    <PanelRoot className="h-full min-h-0">
      <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
        <ResizablePanel defaultSize={28} minSize={20} maxSize={45}>
          {fileTreePane}
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={72} minSize={40}>
          <PanelBody padding={false} scroll={false} className="h-full">
            <DesignFileEditor />
          </PanelBody>
        </ResizablePanel>
      </ResizablePanelGroup>
    </PanelRoot>
  );
});
