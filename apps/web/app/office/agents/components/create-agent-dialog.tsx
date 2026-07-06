"use client";

import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@kandev/ui/button";
import { Input } from "@kandev/ui/input";
import { Label } from "@kandev/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@kandev/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kandev/ui/select";
import { toast } from "sonner";
import { useAppStore } from "@/components/state-provider";
import { createAgentProfile } from "@/lib/api/domains/office-api";
import type { AgentRole, AgentProfile } from "@/lib/state/slices/office/types";

type CreateAgentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type FormState = {
  name: string;
  role: AgentRole;
  reportsTo: string;
  budgetCents: number;
  maxConcurrent: number;
  executorPref: string;
};

const INITIAL_STATE: FormState = {
  name: "",
  role: "worker",
  reportsTo: "",
  budgetCents: 0,
  maxConcurrent: 1,
  executorPref: "",
};

function NameField({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (v: string) => void;
  t: (key: string) => string;
}) {
  return (
    <div>
      <Label>{t("office.createAgent.name")}</Label>
      <Input
        placeholder={t("office.createAgent.namePlaceholder")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1"
        autoFocus
      />
      <p className="text-xs text-muted-foreground mt-1">{t("office.createAgent.nameHint")}</p>
    </div>
  );
}

function RoleAndReports({
  role,
  reportsTo,
  agents,
  roles,
  onChange,
  t,
}: {
  role: AgentRole;
  reportsTo: string;
  agents: AgentProfile[];
  roles: Array<{ id: string; label: string }>;
  onChange: (patch: Partial<FormState>) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <Label>{t("office.createAgent.role")}</Label>
        <Select value={role} onValueChange={(v) => onChange({ role: v as AgentRole })}>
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
        <p className="text-xs text-muted-foreground mt-1">{t("office.createAgent.roleHint")}</p>
      </div>
      <div className="flex-1">
        <Label>{t("office.createAgent.reportsTo")}</Label>
        <Select
          value={reportsTo || "__none__"}
          onValueChange={(v) => onChange({ reportsTo: v === "__none__" ? "" : v })}
        >
          <SelectTrigger className="mt-1 cursor-pointer">
            <SelectValue placeholder={t("office.createAgent.reportsToPlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__" className="cursor-pointer">
              {t("office.createAgent.reportsToNone")}
            </SelectItem>
            {agents.map((a) => (
              <SelectItem key={a.id} value={a.id} className="cursor-pointer">
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground mt-1">
          {t("office.createAgent.reportsToHint")}
        </p>
      </div>
    </div>
  );
}

function BudgetAndConcurrency({
  budgetCents,
  maxConcurrent,
  onChange,
  t,
}: {
  budgetCents: number;
  maxConcurrent: number;
  onChange: (patch: Partial<FormState>) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <Label>{t("office.createAgent.monthlyBudget")}</Label>
        <Input
          type="number"
          min={0}
          value={budgetCents / 100}
          onChange={(e) => onChange({ budgetCents: Math.round(Number(e.target.value) * 100) })}
          className="mt-1"
        />
        <p className="text-xs text-muted-foreground mt-1">
          {t("office.createAgent.monthlyBudgetHint")}
        </p>
      </div>
      <div className="flex-1">
        <Label>{t("office.createAgent.maxConcurrent")}</Label>
        <Input
          type="number"
          min={1}
          max={10}
          value={maxConcurrent}
          onChange={(e) => onChange({ maxConcurrent: Number(e.target.value) })}
          className="mt-1"
        />
        <p className="text-xs text-muted-foreground mt-1">
          {t("office.createAgent.maxConcurrentHint")}
        </p>
      </div>
    </div>
  );
}

function ExecutorPreferenceField({
  value,
  executorTypes,
  onChange,
  t,
}: {
  value: string;
  executorTypes: Array<{ id: string; label: string }>;
  onChange: (v: string) => void;
  t: (key: string) => string;
}) {
  return (
    <div>
      <Label>{t("office.createAgent.executorPreference")}</Label>
      <Select
        value={value || "__inherit__"}
        onValueChange={(v) => onChange(v === "__inherit__" ? "" : v)}
      >
        <SelectTrigger className="mt-1 cursor-pointer">
          <SelectValue placeholder={t("office.createAgent.executorHint")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__inherit__" className="cursor-pointer">
            {t("office.createAgent.inherit")}
          </SelectItem>
          {executorTypes.map((et) => (
            <SelectItem key={et.id} value={et.id} className="cursor-pointer">
              {et.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground mt-1">{t("office.createAgent.executorHint")}</p>
    </div>
  );
}

const FALLBACK_ROLES = [
  { id: "ceo", label: "CEO" },
  { id: "worker", label: "Worker" },
  { id: "specialist", label: "Specialist" },
  { id: "assistant", label: "Assistant" },
  { id: "security", label: "Security" },
  { id: "qa", label: "QA" },
  { id: "devops", label: "DevOps" },
];

const FALLBACK_EXECUTOR_TYPES = [
  { id: "local_pc", label: "Local (standalone)" },
  { id: "local_docker", label: "Local Docker" },
  { id: "sprites", label: "Sprites (remote sandbox)" },
];

export function CreateAgentDialog({ open, onOpenChange }: CreateAgentDialogProps) {
  const { t } = useTranslation();
  const workspaceId = useAppStore((s) => s.workspaces.activeId);
  const agents = useAppStore((s) => s.office.agentProfiles);
  const meta = useAppStore((s) => s.office.meta);
  const addOfficeAgentProfile = useAppStore((s) => s.addOfficeAgentProfile);

  const roles = meta?.roles.map((r) => ({ id: r.id, label: r.label })) ?? FALLBACK_ROLES;
  const executorTypes =
    meta?.executorTypes.map((e) => ({ id: e.id, label: e.label })) ?? FALLBACK_EXECUTOR_TYPES;

  const [state, setState] = useState<FormState>(INITIAL_STATE);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = useCallback(
    (patch: Partial<FormState>) => setState((prev) => ({ ...prev, ...patch })),
    [],
  );

  const handleCreate = useCallback(async () => {
    if (!state.name.trim() || !workspaceId) return;
    setSubmitting(true);
    try {
      const result = await createAgentProfile(workspaceId, {
        name: state.name.trim(),
        role: state.role,
        reportsTo: state.reportsTo || undefined,
        budgetMonthlyCents: state.budgetCents,
        maxConcurrentSessions: state.maxConcurrent,
        executorPreference: state.executorPref ? { type: state.executorPref } : undefined,
      } as Partial<AgentProfile>);
      if (result) {
        addOfficeAgentProfile(result);
      }
      setState(INITIAL_STATE);
      onOpenChange(false);
      toast.success(
        result?.status === "pending_approval"
          ? t("office.createAgent.awaitingApproval")
          : t("office.createAgent.created"),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("office.createAgent.createFailed"));
    } finally {
      setSubmitting(false);
    }
  }, [state, workspaceId, addOfficeAgentProfile, onOpenChange, t]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("office.createAgent.title")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <NameField value={state.name} onChange={(v) => handleChange({ name: v })} t={t} />
          <RoleAndReports
            role={state.role}
            reportsTo={state.reportsTo}
            agents={agents}
            roles={roles}
            onChange={handleChange}
            t={t}
          />
          <BudgetAndConcurrency
            budgetCents={state.budgetCents}
            maxConcurrent={state.maxConcurrent}
            onChange={handleChange}
            t={t}
          />
          <ExecutorPreferenceField
            value={state.executorPref}
            executorTypes={executorTypes}
            onChange={(v) => handleChange({ executorPref: v })}
            t={t}
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="cursor-pointer">
            {t("office.createAgent.cancel")}
          </Button>
          <Button
            onClick={handleCreate}
            disabled={!state.name.trim() || submitting}
            className="cursor-pointer"
          >
            {submitting ? t("office.createAgent.creating") : t("office.createAgent.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
