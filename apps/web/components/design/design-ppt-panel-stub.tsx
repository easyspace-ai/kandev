"use client";

import { PanelBody, PanelRoot } from "@/components/task/panel-primitives";

type DesignPPTPanelStubProps = {
  panelLabel: string;
};

/** Placeholder for Phase 5 PPT editor panels (slides / ppt tabs). */
export function DesignPPTPanelStub({ panelLabel }: DesignPPTPanelStubProps) {
  return (
    <PanelRoot className="h-full min-h-0">
      <PanelBody className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
        <p className="font-medium text-foreground">{panelLabel}</p>
        <p>PPT editing is not available yet. Enable Phase 5 panels when project kind is ppt.</p>
      </PanelBody>
    </PanelRoot>
  );
}
