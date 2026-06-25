"use client";

import { Card } from "@kandev/ui/card";
import { useAppStore } from "@/components/state-provider";

type DesignStepReviewProps = {
  workspaceName: string;
  agentProfileLabel: string;
  executorPreference: string;
};

const FALLBACK_EXECUTOR_LABELS: Record<string, string> = {
  local_pc: "Local (standalone)",
  local_docker: "Local Docker",
  sprites: "Sprites (remote sandbox)",
};

export function DesignStepReview({
  workspaceName,
  agentProfileLabel,
  executorPreference,
}: DesignStepReviewProps) {
  const meta = useAppStore((s) => s.office.meta);
  const executorLabel =
    meta?.executorTypes.find((e) => e.id === executorPreference)?.label ??
    FALLBACK_EXECUTOR_LABELS[executorPreference] ??
    executorPreference;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Review and create</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Bundled design skills and the Design Builder agent profile will be configured for new
          projects.
        </p>
      </div>
      <Card className="divide-y divide-border">
        <ReviewRow label="Workspace" value={workspaceName || "Design Workspace"} />
        <ReviewRow label="Default agent profile" value={agentProfileLabel || "Not selected"} />
        <ReviewRow label="Default executor" value={executorLabel} />
        <ReviewRow label="Workflow" value="Design Default" />
      </Card>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}
