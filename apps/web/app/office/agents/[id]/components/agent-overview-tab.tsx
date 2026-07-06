"use client";

import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@kandev/ui/card";
import { Input } from "@kandev/ui/input";
import { Label } from "@kandev/ui/label";
import { Button } from "@kandev/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kandev/ui/select";
import { IconRefresh } from "@tabler/icons-react";
import { toast } from "sonner";
import { useAppStore } from "@/components/state-provider";
import { updateAgentProfile, getAgentUtilization } from "@/lib/api/domains/office-api";
import type { AgentProfile, AgentRole, ProviderUsage } from "@/lib/state/slices/office/types";
import { UtilizationBars } from "@/app/office/components/utilization-bars";

type AgentOverviewTabProps = {
  agent: AgentProfile;
};

function IdentityCard({
  name,
  role,
  reportsToName,
  roles,
  onNameChange,
  onRoleChange,
  t,
}: {
  name: string;
  role: AgentRole;
  reportsToName: string;
  roles: Array<{ id: string; label: string }>;
  onNameChange: (v: string) => void;
  onRoleChange: (v: AgentRole) => void;
  t: (key: string) => string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">{t("office.agentConfig.identity.title")}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {t("office.agentConfig.identity.description")}
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <Label>{t("office.agentConfig.identity.name")}</Label>
          <Input value={name} onChange={(e) => onNameChange(e.target.value)} className="mt-1" />
        </div>
        <div className="flex gap-4">
          <div className="flex-1">
            <Label>{t("office.agentConfig.identity.role")}</Label>
            <Select value={role} onValueChange={(v) => onRoleChange(v as AgentRole)}>
              <SelectTrigger className="mt-1 cursor-pointer">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => (
                  <SelectItem key={r.id} value={r.id} className="cursor-pointer">
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1">
            <Label>{t("office.agentConfig.identity.reportsTo")}</Label>
            <Input value={reportsToName} disabled className="mt-1" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ConfigurationCard({
  budget,
  maxConcurrent,
  executorType,
  executorTypes,
  onBudgetChange,
  onMaxConcurrentChange,
  onExecutorTypeChange,
  t,
}: {
  budget: number;
  maxConcurrent: number;
  executorType: string;
  executorTypes: Array<{ id: string; label: string }>;
  onBudgetChange: (v: number) => void;
  onMaxConcurrentChange: (v: number) => void;
  onExecutorTypeChange: (v: string) => void;
  t: (key: string) => string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">{t("office.workspaceSettings.configuration")}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {t("office.agentConfig.orchestration.description")}
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-4">
          <div className="flex-1">
            <Label>{t("office.agentConfig.orchestration.monthlyBudget")}</Label>
            <Input
              type="number"
              min={0}
              value={budget}
              onChange={(e) => onBudgetChange(Number(e.target.value))}
              className="mt-1"
            />
          </div>
          <div className="flex-1">
            <Label>{t("office.agentConfig.orchestration.maxConcurrent")}</Label>
            <Input
              type="number"
              min={1}
              max={10}
              value={maxConcurrent}
              onChange={(e) => onMaxConcurrentChange(Number(e.target.value))}
              className="mt-1"
            />
          </div>
        </div>
        <div>
          <Label>{t("office.agentConfig.orchestration.executorPreference")}</Label>
          <Select
            value={executorType || "__inherit__"}
            onValueChange={(v) => onExecutorTypeChange(v === "__inherit__" ? "" : v)}
          >
            <SelectTrigger className="mt-1 cursor-pointer">
              <SelectValue placeholder={t("office.agentConfig.orchestration.inheritPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__inherit__" className="cursor-pointer">
                {t("office.agentConfig.orchestration.inherit")}
              </SelectItem>
              {executorTypes.map((et) => (
                <SelectItem key={et.id} value={et.id} className="cursor-pointer">
                  {et.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}

function QuotaCard({
  agentId,
  initialUsage,
  t,
}: {
  agentId: string;
  initialUsage: ProviderUsage | null | undefined;
  t: (key: string) => string;
}) {
  const [usage, setUsage] = useState<ProviderUsage | null>(initialUsage ?? null);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await getAgentUtilization(agentId);
      setUsage(result.utilization);
    } catch {
      toast.error(t("office.agentDashboard.noRuns"));
    } finally {
      setRefreshing(false);
    }
  }, [agentId, t]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm">{t("office.agentDashboard.totalCost")}</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              {t("office.agentDashboard.monthlyCost")}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleRefresh}
            disabled={refreshing}
            className="cursor-pointer h-7 w-7"
            title={t("common.actions.refresh")}
          >
            <IconRefresh className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {usage ? (
          <UtilizationBars usage={usage} />
        ) : (
          <p className="text-xs text-muted-foreground">{t("office.agentDashboard.noBudget")}</p>
        )}
      </CardContent>
    </Card>
  );
}

const FALLBACK_ROLES = [
  { id: "ceo", label: "CEO" },
  { id: "worker", label: "Worker" },
  { id: "specialist", label: "Specialist" },
  { id: "assistant", label: "Assistant" },
];

const FALLBACK_EXECUTOR_TYPES = [
  { id: "local_pc", label: "Local (standalone)" },
  { id: "local_docker", label: "Local Docker" },
  { id: "sprites", label: "Sprites (remote sandbox)" },
];

export function AgentOverviewTab({ agent }: AgentOverviewTabProps) {
  const { t } = useTranslation();
  const agents = useAppStore((s) => s.office.agentProfiles);
  const meta = useAppStore((s) => s.office.meta);
  const updateStore = useAppStore((s) => s.updateOfficeAgentProfile);

  const roles = meta?.roles.map((r) => ({ id: r.id, label: r.label })) ?? FALLBACK_ROLES;
  const executorTypes =
    meta?.executorTypes.map((e) => ({ id: e.id, label: e.label })) ?? FALLBACK_EXECUTOR_TYPES;

  const [name, setName] = useState(agent.name);
  const [role, setRole] = useState<AgentRole>(agent.role);
  const [budget, setBudget] = useState(agent.budgetMonthlyCents / 100);
  const [maxConcurrent, setMaxConcurrent] = useState(agent.maxConcurrentSessions);
  const [executorType, setExecutorType] = useState(agent.executorPreference?.type ?? "");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const markDirty = useCallback(() => setDirty(true), []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await updateAgentProfile(agent.id, {
        name,
        role,
        budgetMonthlyCents: Math.round(budget * 100),
        maxConcurrentSessions: maxConcurrent,
        executorPreference: executorType ? { type: executorType } : undefined,
      } as Partial<AgentProfile>);
      updateStore(agent.id, {
        name,
        role,
        budgetMonthlyCents: Math.round(budget * 100),
        maxConcurrentSessions: maxConcurrent,
        executorPreference: executorType ? { type: executorType } : undefined,
      });
      setDirty(false);
      toast.success(t("office.agentConfig.saved"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("office.agentConfig.saveFailed"));
    } finally {
      setSaving(false);
    }
  }, [agent.id, name, role, budget, maxConcurrent, executorType, updateStore, t]);

  const reportsToAgent = agents.find((a) => a.id === agent.reportsTo);

  const isSubscription = agent.billingType === "subscription";

  return (
    <div className="space-y-4 mt-4">
      <IdentityCard
        name={name}
        role={role}
        reportsToName={reportsToAgent?.name ?? t("common.status.none")}
        roles={roles}
        onNameChange={(v) => {
          setName(v);
          markDirty();
        }}
        onRoleChange={(v) => {
          setRole(v);
          markDirty();
        }}
        t={t}
      />
      <ConfigurationCard
        budget={budget}
        maxConcurrent={maxConcurrent}
        executorType={executorType}
        executorTypes={executorTypes}
        onBudgetChange={(v) => {
          setBudget(v);
          markDirty();
        }}
        onMaxConcurrentChange={(v) => {
          setMaxConcurrent(v);
          markDirty();
        }}
        onExecutorTypeChange={(v) => {
          setExecutorType(v);
          markDirty();
        }}
        t={t}
      />
      {isSubscription && <QuotaCard agentId={agent.id} initialUsage={agent.utilization} t={t} />}
      {dirty && (
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} className="cursor-pointer">
            {saving ? t("office.agentConfig.saving") : t("common.actions.save")}
          </Button>
        </div>
      )}
    </div>
  );
}
