"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@kandev/ui/collapsible";
import { Switch } from "@kandev/ui/switch";
import { Badge } from "@kandev/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kandev/ui/select";
import { IconChevronDown, IconAlertTriangle } from "@tabler/icons-react";
import type {
  AgentRoutingOverrides,
  Tier,
  TierPerReason,
  WakeReason,
  WorkspaceRouting,
} from "@/lib/state/slices/office/types";
import {
  USE_AGENT_TIER,
  WAKE_REASONS,
} from "../../../workspace/routing/components/wake-reason-info";

type Props = {
  overrides: AgentRoutingOverrides;
  setOverrides: (next: AgentRoutingOverrides) => void;
  workspaceConfig: WorkspaceRouting | undefined;
};

// AgentWakeReasonOverrides is the per-agent override surface for the
// wake-reason tier policy. Collapsed by default — most agents inherit
// the workspace policy. When expanded, the user can flip a switch to
// override and pick a tier (or "use agent's normal tier") per reason.
export function AgentWakeReasonOverrides({ overrides, setOverrides, workspaceConfig }: Props) {
  const { t } = useTranslation();
  const isOverriding = overrides.tier_per_reason_source === "override";
  const [open, setOpen] = useState(isOverriding);
  const wsPolicy = workspaceConfig?.tier_per_reason ?? {};
  const agentMap = overrides.tier_per_reason ?? {};
  const handleToggle = (on: boolean) => {
    if (on) {
      setOverrides({
        ...overrides,
        tier_per_reason_source: "override",
        tier_per_reason: { ...wsPolicy, ...agentMap },
      });
    } else {
      setOverrides({
        ...overrides,
        tier_per_reason_source: "inherit",
        tier_per_reason: {},
      });
    }
  };
  const handleRowChange = (reason: WakeReason, tier: Tier | typeof USE_AGENT_TIER) => {
    const next: TierPerReason = { ...agentMap };
    if (tier === USE_AGENT_TIER) {
      delete next[reason];
    } else {
      next[reason] = tier;
    }
    setOverrides({ ...overrides, tier_per_reason: next });
  };
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-md border border-border">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between p-3 cursor-pointer hover:bg-muted/50"
        >
          <div className="text-left space-y-0.5">
            <p className="text-sm font-medium">
              {t("office.agentRouting.wakeReason.overrideTiers")}
            </p>
            <InheritedSummary wsPolicy={wsPolicy} overriding={isOverriding} t={t} />
          </div>
          <IconChevronDown
            className={`h-4 w-4 text-muted-foreground transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 border-t border-border p-3">
        <ToggleHeader checked={isOverriding} onChange={handleToggle} t={t} />
        {isOverriding && workspaceConfig && (
          <OverrideTable
            wsPolicy={wsPolicy}
            agentMap={agentMap}
            workspaceConfig={workspaceConfig}
            onChange={handleRowChange}
            t={t}
          />
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function ToggleHeader({
  checked,
  onChange,
  t,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm">{t("office.agentRouting.wakeReason.overridePolicy")}</span>
        <Switch checked={checked} onCheckedChange={onChange} className="cursor-pointer" />
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">
        {t("office.agentRouting.wakeReason.overrideHint")}
      </p>
    </div>
  );
}

function InheritedSummary({
  wsPolicy,
  overriding,
  t,
}: {
  wsPolicy: TierPerReason;
  overriding: boolean;
  t: (key: string) => string;
}) {
  if (overriding) {
    return (
      <p className="text-xs text-muted-foreground">
        {t("office.agentRouting.wakeReason.usingAgentOverrides")}
      </p>
    );
  }
  const parts = WAKE_REASONS.map((r) => {
    const tier = wsPolicy[r.id];
    if (!tier) return null;
    return `${r.label} → ${tier}`;
  }).filter((s): s is string => s !== null);
  if (parts.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {t("office.agentRouting.wakeReason.inheritsWorkspacePolicy")} (
        {t("office.agentRouting.wakeReason.noWakeReasonTiers")}).
      </p>
    );
  }
  return (
    <p className="text-xs text-muted-foreground">
      {t("office.agentRouting.wakeReason.inheritsWorkspacePolicy")}: {parts.join(", ")}.
    </p>
  );
}

const TIER_OPTIONS: Array<{ value: Tier; label: string }> = [
  { value: "frontier", label: "Frontier" },
  { value: "balanced", label: "Balanced" },
  { value: "economy", label: "Economy" },
];

type OverrideTableProps = {
  wsPolicy: TierPerReason;
  agentMap: TierPerReason;
  workspaceConfig: WorkspaceRouting;
  onChange: (reason: WakeReason, tier: Tier | typeof USE_AGENT_TIER) => void;
};

function OverrideTable({
  wsPolicy,
  agentMap,
  workspaceConfig,
  onChange,
  t,
}: OverrideTableProps & { t: (key: string) => string }) {
  return (
    <div className="divide-y divide-border">
      {WAKE_REASONS.map((row) => {
        const tier = agentMap[row.id];
        const inheritedTier = wsPolicy[row.id];
        return (
          <div key={row.id} className="py-2 space-y-1.5 first:pt-0 last:pb-0">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium uppercase tracking-wide">{row.label}</span>
              <Select
                value={tier ?? USE_AGENT_TIER}
                onValueChange={(v) => onChange(row.id, v as Tier | typeof USE_AGENT_TIER)}
              >
                <SelectTrigger className="w-[220px] cursor-pointer">
                  <SelectValue placeholder={t("office.agentRouting.wakeReason.useAgentTier")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={USE_AGENT_TIER} className="cursor-pointer">
                    {t("office.agentRouting.wakeReason.useAgentTier")}
                  </SelectItem>
                  {TIER_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="cursor-pointer">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-[11px] text-muted-foreground pl-1 leading-relaxed">{row.short}</p>
            {inheritedTier && !tier && (
              <p className="text-[11px] text-muted-foreground/80 pl-1">
                Workspace default for this reason:{" "}
                <Badge variant="secondary" className="capitalize">
                  {inheritedTier}
                </Badge>
              </p>
            )}
            <UnmappedWarning tier={tier} config={workspaceConfig} />
          </div>
        );
      })}
    </div>
  );
}

function UnmappedWarning({
  tier,
  config,
  t,
}: {
  tier: Tier | undefined;
  config: WorkspaceRouting;
  t: (key: string, opts?: Record<string, string>) => string;
}) {
  if (!tier) return null;
  const order =
    config.provider_order && config.provider_order.length > 0 ? config.provider_order : [];
  for (const providerId of order) {
    const m = config.provider_profiles?.[providerId]?.tier_map?.[tier];
    if (m) return null;
  }
  return (
    <p className="text-[11px] text-destructive flex items-center gap-1 pl-1">
      <IconAlertTriangle className="h-3 w-3" />
      {t("office.agentRouting.wakeReason.noProviderForTier", { tier })}
    </p>
  );
}
