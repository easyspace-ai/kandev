"use client";

import { useMemo, useState } from "react";
import { Badge } from "@kandev/ui/badge";
import { Button } from "@kandev/ui/button";
import { Label } from "@kandev/ui/label";
import { Combobox, type ComboboxOption } from "@/components/combobox";
import { useAppStore } from "@/components/state-provider";
import type { AgentProfileOption } from "@/lib/state/slices/settings/types";
import { getCapabilityWarning } from "@/lib/capability-warning";
import { getExecutorIcon } from "@/lib/executor-icons";
import { ToggleGroup, ToggleGroupItem } from "@kandev/ui/toggle-group";

const FALLBACK_EXECUTOR_OPTIONS = [
  { id: "local_pc", label: "Local (standalone)", description: "Run on host machine" },
  { id: "local_docker", label: "Local Docker", description: "Run in a local Docker container" },
  {
    id: "sprites",
    label: "Sprites (remote sandbox)",
    description: "Run in a Sprites cloud environment (requires Node tooling)",
  },
];

const DESIGN_BUILDER_LABEL = "Design Builder";

type DesignStepAgentProps = {
  agentProfileId: string;
  executorPreference: string;
  agentProfiles: AgentProfileOption[];
  onChange: (patch: { agentProfileId?: string; executorPreference?: string }) => void;
};

function isProfileDisabled(profile: AgentProfileOption | undefined): boolean {
  if (!profile) return true;
  return (
    profile.cli_passthrough ||
    !!getCapabilityWarning(profile.capability_status, profile.capability_error)
  );
}

function DesignBuilderCard({
  designBuilder,
  usingBuilder,
}: {
  designBuilder: AgentProfileOption | undefined;
  usingBuilder: boolean;
}) {
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{DESIGN_BUILDER_LABEL}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Edits dashboard specs, components, and preview-ready files with design MCP tools.
          </p>
        </div>
        <Badge variant="secondary" className="shrink-0">
          Recommended
        </Badge>
      </div>
      {designBuilder && usingBuilder ? (
        <p className="mt-3 text-xs text-muted-foreground">{designBuilder.label}</p>
      ) : null}
      {!designBuilder ? (
        <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
          Design Builder will be created on setup when bundled Whale (whale-acp) is available.
        </p>
      ) : null}
    </div>
  );
}

function DesignExecutorPicker({
  executorPreference,
  executorOptions,
  onChange,
}: {
  executorPreference: string;
  executorOptions: typeof FALLBACK_EXECUTOR_OPTIONS;
  onChange: (patch: { executorPreference?: string }) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-sm">Default executor</Label>
      <ToggleGroup
        type="single"
        value={executorPreference}
        onValueChange={(value) => {
          if (value) onChange({ executorPreference: value });
        }}
        className="flex flex-wrap justify-start gap-2"
      >
        {executorOptions.map((exec) => {
          const Icon = getExecutorIcon(exec.id);
          return (
            <ToggleGroupItem
              key={exec.id}
              value={exec.id}
              className="cursor-pointer gap-2 px-3 text-xs"
              aria-label={exec.label}
            >
              <Icon className="size-3.5 shrink-0" />
              {exec.label}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      <p className="text-xs text-muted-foreground">
        Use Local (standalone) for Vite preview on your machine. Sprites may lack Node unless
        configured.
      </p>
    </div>
  );
}

export function DesignStepAgent({
  agentProfileId,
  executorPreference,
  agentProfiles,
  onChange,
}: DesignStepAgentProps) {
  const meta = useAppStore((s) => s.office.meta);
  const executorOptions = meta?.executorTypes ?? FALLBACK_EXECUTOR_OPTIONS;
  const [showAdvanced, setShowAdvanced] = useState(false);

  const designBuilder = useMemo(
    () => agentProfiles.find((p) => p.label.includes(DESIGN_BUILDER_LABEL)),
    [agentProfiles],
  );

  const overrideOptions: ComboboxOption[] = useMemo(
    () =>
      agentProfiles
        .filter((p) => p.id !== designBuilder?.id)
        .map((p) => ({
          value: p.id,
          label: p.label,
          disabled: isProfileDisabled(p),
        })),
    [agentProfiles, designBuilder?.id],
  );

  const selectedOverride = agentProfiles.find((p) => p.id === agentProfileId);
  const usingBuilder = designBuilder ? agentProfileId === designBuilder.id : !showAdvanced;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Design Builder agent</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Design workspace uses a built-in <strong>{DESIGN_BUILDER_LABEL}</strong> profile (Pi ACP +
          design skills). You can change it later under advanced settings.
        </p>
      </div>

      <DesignBuilderCard designBuilder={designBuilder} usingBuilder={usingBuilder} />

      <DesignExecutorPicker
        executorPreference={executorPreference}
        executorOptions={executorOptions}
        onChange={onChange}
      />

      <div className="space-y-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="cursor-pointer px-0 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => setShowAdvanced((open) => !open)}
        >
          {showAdvanced ? "Hide" : "Show"} advanced: choose a different agent profile
        </Button>
        {showAdvanced ? (
          <div className="space-y-2">
            <Label className="text-sm">Override agent profile</Label>
            <Combobox
              options={overrideOptions}
              value={usingBuilder ? "" : agentProfileId}
              onValueChange={(value) => {
                if (value) onChange({ agentProfileId: value });
                else if (designBuilder) onChange({ agentProfileId: designBuilder.id });
              }}
              placeholder="Select another profile…"
              emptyText="No other profiles available"
            />
            {selectedOverride && isProfileDisabled(selectedOverride) ? (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Selected profile may be incompatible with design MCP tooling.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
