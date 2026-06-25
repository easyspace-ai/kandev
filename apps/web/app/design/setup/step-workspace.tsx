"use client";

import { Input } from "@kandev/ui/input";
import { Label } from "@kandev/ui/label";

type DesignStepWorkspaceProps = {
  workspaceName: string;
  onChange: (patch: { workspaceName?: string }) => void;
};

export function DesignStepWorkspace({ workspaceName, onChange }: DesignStepWorkspaceProps) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Set up your Design workspace</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Design workspaces host website projects with agent-driven editing, live preview, and data
          panels. You&apos;ll pick a default agent profile so tasks inherit your workspace MCP
          configuration.
        </p>
      </div>
      <div>
        <Label htmlFor="design-workspace-name">Workspace name</Label>
        <Input
          id="design-workspace-name"
          value={workspaceName}
          onChange={(e) => onChange({ workspaceName: e.target.value })}
          placeholder="Design Workspace"
          className="mt-1"
          autoFocus
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Installs the design-default workflow (Plan → Build → Preview Review → Publish).
        </p>
      </div>
    </div>
  );
}
