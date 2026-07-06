"use client";

import { IconExternalLink, IconLayoutGrid, IconPointer, IconRefresh } from "@tabler/icons-react";
import { Button } from "@kandev/ui/button";
import { Input } from "@kandev/ui/input";
import { InspectButton } from "@/components/task/inspector/inspect-button";
import { cn } from "@/lib/utils";

type BrowserMode = "browse" | "inspect" | "design" | "layout";

function ModeLabel({ mode }: { mode: BrowserMode }) {
  if (mode === "inspect")
    return <span className="text-[10px] text-amber-600">Inspect — pin comments on preview</span>;
  if (mode === "design")
    return <span className="text-[10px] text-primary">Design — click elements to edit</span>;
  if (mode === "layout")
    return (
      <span className="text-[10px] text-emerald-600">Layout — drag panels to save layout</span>
    );
  return null;
}

export function DesignBrowserToolbar({
  previewUrl,
  browserMode,
  supportsLayoutMode,
  onRefresh,
  onSetMode,
  annotationCount,
}: {
  previewUrl: string;
  browserMode: BrowserMode;
  supportsLayoutMode: boolean;
  onRefresh: () => void;
  onSetMode: (mode: BrowserMode) => void;
  annotationCount: number;
}) {
  const designMode = browserMode === "design";
  const layoutEditMode = browserMode === "layout";
  return (
    <>
      <Input className="h-6 min-w-[180px] flex-1 font-mono text-xs" value={previewUrl} readOnly />
      <Button
        size="sm"
        variant="outline"
        className="cursor-pointer"
        onClick={() => window.open(previewUrl, "_blank", "noopener,noreferrer")}
        title="Open in new tab"
      >
        <IconExternalLink className="h-4 w-4" />
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="cursor-pointer"
        onClick={onRefresh}
        title="Refresh"
      >
        <IconRefresh className="h-4 w-4" />
      </Button>
      <InspectButton
        active={browserMode === "inspect"}
        count={annotationCount}
        onToggle={() => onSetMode("inspect")}
      />
      <Button
        size="sm"
        variant={designMode ? "default" : "outline"}
        className={cn("cursor-pointer text-xs", designMode && "bg-primary text-primary-foreground")}
        onClick={() => onSetMode("design")}
        title="Design mode — click elements to edit text and styles"
      >
        <IconPointer className="mr-1 h-3.5 w-3.5" />
        Design
      </Button>
      {supportsLayoutMode && (
        <Button
          size="sm"
          variant={layoutEditMode ? "default" : "outline"}
          className={cn(
            "cursor-pointer text-xs",
            layoutEditMode && "bg-primary text-primary-foreground",
          )}
          onClick={() => onSetMode("layout")}
          title="Layout mode — drag panels to rearrange"
        >
          <IconLayoutGrid className="mr-1 h-3.5 w-3.5" />
          Layout
        </Button>
      )}
      <ModeLabel mode={browserMode} />
    </>
  );
}
