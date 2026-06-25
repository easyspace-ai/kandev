"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "@/lib/routing/client-router";
import { toast } from "sonner";
import { completeDesignOnboarding } from "@/lib/design/design-api";
import { CloseButton } from "@/app/office/setup/close-button";
import { DesignSetupComplete } from "./setup-complete";
import { DesignStepAgent } from "./design-step-agent";
import { loadDesignSetupRouteData, type DesignSetupWizardProps } from "./setup-route-data";
import { DesignStepReview } from "./step-review";
import { DesignStepWorkspace } from "./step-workspace";
import { DesignWizardFooter, designSetupStepCount } from "./wizard-footer";

type WizardData = {
  workspaceName: string;
  agentProfileId: string;
  executorPreference: string;
};

function getInitialData(suggestedName: string, defaultProfileId?: string): WizardData {
  return {
    workspaceName: suggestedName,
    agentProfileId: defaultProfileId ?? "",
    executorPreference: "local_pc",
  };
}

function computeCanAdvance(step: number, data: WizardData): boolean {
  if (step === 0) return data.workspaceName.trim() !== "";
  if (step === 1) return data.agentProfileId !== "";
  return true;
}

function dotColor(index: number, current: number): string {
  if (index === current) return "bg-primary";
  if (index < current) return "bg-primary/50";
  return "bg-muted";
}

export function DesignSetupWizard(props: DesignSetupWizardProps) {
  const [step, setStep] = useState(0);
  const [profileOptions] = useState(props.agentProfiles);
  const [data, setData] = useState<WizardData>(() =>
    getInitialData(props.suggestedWorkspaceName, props.defaultAgentProfileId),
  );
  const [submitting, setSubmitting] = useState(false);
  const [completedWorkspaceId, setCompletedWorkspaceId] = useState<string | null>(null);

  const patch = useCallback((updates: Partial<WizardData>) => {
    setData((prev) => ({ ...prev, ...updates }));
  }, []);

  const canAdvance = computeCanAdvance(step, data);

  const handleSubmit = useCallback(async () => {
    setSubmitting(true);
    try {
      const result = await completeDesignOnboarding({
        workspace_name: data.workspaceName.trim(),
        agent_profile_id: data.agentProfileId,
        executor_preference: data.executorPreference,
      });
      toast.success("Design workspace created");
      setCompletedWorkspaceId(result.workspace_id ?? null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to complete setup");
    } finally {
      setSubmitting(false);
    }
  }, [data]);

  if (completedWorkspaceId) {
    return (
      <DesignSetupComplete
        workspaceId={completedWorkspaceId}
        workspaceName={data.workspaceName.trim()}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
      <div className="relative mx-auto w-full max-w-2xl px-6">
        <CloseButton href="/" />
        <StepIndicator current={step} total={designSetupStepCount} />
        <div className="mt-8">
          {step === 0 ? (
            <DesignStepWorkspace workspaceName={data.workspaceName} onChange={patch} />
          ) : null}
          {step === 1 ? (
            <DesignStepAgent
              agentProfileId={data.agentProfileId}
              executorPreference={data.executorPreference}
              agentProfiles={profileOptions}
              onChange={(updates) =>
                patch({
                  agentProfileId: updates.agentProfileId ?? data.agentProfileId,
                  executorPreference: updates.executorPreference ?? data.executorPreference,
                })
              }
            />
          ) : null}
          {step === 2 ? (
            <DesignStepReview
              workspaceName={data.workspaceName}
              agentProfileLabel={
                profileOptions.find((p) => p.id === data.agentProfileId)?.label ?? ""
              }
              executorPreference={data.executorPreference}
            />
          ) : null}
        </div>
        <DesignWizardFooter
          step={step}
          canAdvance={canAdvance}
          submitting={submitting}
          onBack={() => setStep((s) => s - 1)}
          onNext={() => setStep((s) => s + 1)}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}

function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center justify-center gap-2">
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className={`h-2 w-2 rounded-full transition-colors ${dotColor(i, current)}`} />
      ))}
    </div>
  );
}

/** Client route shell: loads setup data and handles redirects. */
export function DesignSetupPageClient({ mode }: { mode?: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [wizardProps, setWizardProps] = useState<DesignSetupWizardProps | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadDesignSetupRouteData(mode).then((result) => {
      if (cancelled) return;
      if (result.kind === "redirect") {
        router.replace(result.href);
        return;
      }
      setWizardProps(result.props);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, router]);

  if (!ready || !wizardProps) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading setup…
      </div>
    );
  }
  return <DesignSetupWizard {...wizardProps} />;
}
