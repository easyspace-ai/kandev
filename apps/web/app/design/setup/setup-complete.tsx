"use client";

import { useEffect } from "react";
import { useRouter } from "@/lib/routing/client-router";
import { Button } from "@kandev/ui/button";
import { IconCheck, IconPalette } from "@tabler/icons-react";
import { rememberLastDesignWorkspace } from "@/components/app-sidebar/app-sidebar-workspace-navigation";

type DesignSetupCompleteProps = {
  workspaceId: string;
  workspaceName: string;
};

export function DesignSetupComplete({ workspaceId, workspaceName }: DesignSetupCompleteProps) {
  const router = useRouter();
  const href = `/design?workspaceId=${encodeURIComponent(workspaceId)}`;

  useEffect(() => {
    rememberLastDesignWorkspace({ id: workspaceId, design_workflow_id: "design-default" });
  }, [workspaceId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
      <div className="mx-auto max-w-md space-y-6 px-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <IconCheck className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold">Design workspace ready</h1>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{workspaceName}</span> is set up with the
            design-default workflow, default agent profile, and bundled design skills.
          </p>
        </div>
        <Button
          className="cursor-pointer"
          onClick={() => {
            router.push(href);
            router.refresh();
          }}
        >
          <IconPalette className="mr-2 h-4 w-4" />
          Open Design workspace
        </Button>
      </div>
    </div>
  );
}
