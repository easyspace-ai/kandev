"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@kandev/ui/button";
import { Input } from "@kandev/ui/input";
import { Label } from "@kandev/ui/label";
import { Textarea } from "@kandev/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@kandev/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kandev/ui/select";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import type { AgentProfile } from "@/lib/state/slices/office/types";

type CreateRoutineDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agents: AgentProfile[];
  onSubmit: (data: {
    name: string;
    description: string;
    taskTitle: string;
    taskDescription: string;
    assigneeAgentProfileId: string;
    concurrencyPolicy: string;
    catchUpPolicy: string;
    catchUpMax: number;
    triggerKind: string;
    cronExpression: string;
    timezone: string;
  }) => void;
};

type RoutineFormState = {
  name: string;
  description: string;
  taskTitle: string;
  taskDesc: string;
  assignee: string;
  concurrency: string;
  catchUpPolicy: string;
  catchUpMax: number;
  triggerKind: string;
  cronExpr: string;
  timezone: string;
};

const INITIAL_ROUTINE_STATE: RoutineFormState = {
  name: "",
  description: "",
  taskTitle: "",
  taskDesc: "",
  assignee: "",
  concurrency: "coalesce_if_active",
  catchUpPolicy: "enqueue_missed_with_cap",
  catchUpMax: 25,
  triggerKind: "cron",
  cronExpr: "",
  timezone: "UTC",
};

const STEP_COUNT = 3;
const STEP_TITLES = ["Details", "Task template", "Schedule"];

function dotColor(index: number, current: number): string {
  if (index === current) return "bg-primary";
  if (index < current) return "bg-primary/50";
  return "bg-muted";
}

function StepIndicator({ current, t }: { current: number; t: (key: string) => string }) {
  return (
    <div className="flex items-center justify-center gap-2 pt-1">
      {STEP_TITLES.map((title, i) => (
        <div
          key={title}
          className={`h-2 w-2 rounded-full transition-colors ${dotColor(i, current)}`}
          aria-label={t("office.routine.create.stepOf")
            .replace("{{current}}", String(i + 1))
            .replace("{{total}}", String(STEP_COUNT))}
        />
      ))}
    </div>
  );
}

function StepDetails({
  state,
  agents,
  onUpdate,
  t,
}: {
  state: RoutineFormState;
  agents: AgentProfile[];
  onUpdate: (patch: Partial<RoutineFormState>) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="routine-name">{t("office.routine.create.name")}</Label>
        <Input
          id="routine-name"
          value={state.name}
          onChange={(e) => onUpdate({ name: e.target.value })}
          placeholder={t("office.routine.create.namePlaceholder")}
          className="mt-1.5"
          autoFocus
        />
      </div>
      <div>
        <Label htmlFor="routine-description">{t("office.routine.create.description")}</Label>
        <Textarea
          id="routine-description"
          value={state.description}
          onChange={(e) => onUpdate({ description: e.target.value })}
          rows={2}
          className="mt-1.5"
        />
      </div>
      <div>
        <Label>{t("office.routine.create.assignee")}</Label>
        <Select value={state.assignee} onValueChange={(v) => onUpdate({ assignee: v })}>
          <SelectTrigger className="cursor-pointer mt-1.5">
            <SelectValue placeholder={t("office.routine.create.assigneePlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            {agents.map((a) => (
              <SelectItem key={a.id} value={a.id} className="cursor-pointer">
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground mt-1.5">
          {t("office.routine.create.assigneeHint")}
        </p>
      </div>
    </div>
  );
}

function StepTaskTemplate({
  state,
  onUpdate,
  t,
}: {
  state: RoutineFormState;
  onUpdate: (patch: Partial<RoutineFormState>) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="routine-task-title">{t("office.routine.create.taskTitleTemplate")}</Label>
        <Input
          id="routine-task-title"
          value={state.taskTitle}
          onChange={(e) => onUpdate({ taskTitle: e.target.value })}
          placeholder={t("office.routine.create.taskTitlePlaceholder")}
          className="mt-1.5"
        />
        <p className="text-xs text-muted-foreground mt-1.5">
          {t("office.routine.create.taskTitleHint")}
        </p>
      </div>
      <div>
        <Label htmlFor="routine-task-desc">{t("office.routine.create.taskDescTemplate")}</Label>
        <Textarea
          id="routine-task-desc"
          value={state.taskDesc}
          onChange={(e) => onUpdate({ taskDesc: e.target.value })}
          rows={4}
          className="mt-1.5"
        />
        <p className="text-xs text-muted-foreground mt-1.5">
          {t("office.routine.create.taskDescHint")}
        </p>
      </div>
    </div>
  );
}

function TriggerFields({
  state,
  onUpdate,
  t,
}: {
  state: RoutineFormState;
  onUpdate: (patch: Partial<RoutineFormState>) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>{t("office.routine.create.triggerType")}</Label>
          <Select value={state.triggerKind} onValueChange={(v) => onUpdate({ triggerKind: v })}>
            <SelectTrigger className="cursor-pointer mt-1.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cron" className="cursor-pointer">
                Cron
              </SelectItem>
              <SelectItem value="webhook" className="cursor-pointer">
                Webhook
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        {state.triggerKind === "cron" && (
          <div>
            <Label htmlFor="routine-cron">{t("office.routine.create.cronExpression")}</Label>
            <Input
              id="routine-cron"
              value={state.cronExpr}
              onChange={(e) => onUpdate({ cronExpr: e.target.value })}
              placeholder="0 9 * * *"
              className="mt-1.5"
            />
          </div>
        )}
      </div>
      {state.triggerKind === "cron" && (
        <>
          <p className="text-xs text-muted-foreground -mt-2">
            {t("office.routine.create.cronHint")}
          </p>
          <div>
            <Label htmlFor="routine-timezone">{t("office.routine.create.timezone")}</Label>
            <Input
              id="routine-timezone"
              value={state.timezone}
              onChange={(e) => onUpdate({ timezone: e.target.value })}
              placeholder="UTC"
              className="mt-1.5"
            />
          </div>
        </>
      )}
    </div>
  );
}

function PolicyFields({
  state,
  onUpdate,
  t,
}: {
  state: RoutineFormState;
  onUpdate: (patch: Partial<RoutineFormState>) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <Label>{t("office.routine.create.concurrency")}</Label>
        <Select value={state.concurrency} onValueChange={(v) => onUpdate({ concurrency: v })}>
          <SelectTrigger className="cursor-pointer mt-1.5">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="skip_if_active" className="cursor-pointer">
              {t("office.routine.create.skipIfActive")}
            </SelectItem>
            <SelectItem value="coalesce_if_active" className="cursor-pointer">
              {t("office.routine.create.coalesce")}
            </SelectItem>
            <SelectItem value="always_create" className="cursor-pointer">
              {t("office.routine.create.alwaysCreate")}
            </SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground mt-1.5">
          {t("office.routine.create.concurrencyHint")}
        </p>
      </div>
      <div>
        <Label>{t("office.routine.create.catchUpPolicy")}</Label>
        <Select value={state.catchUpPolicy} onValueChange={(v) => onUpdate({ catchUpPolicy: v })}>
          <SelectTrigger className="cursor-pointer mt-1.5">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="enqueue_missed_with_cap" className="cursor-pointer">
              {t("office.routine.create.enqueueMissed")}
            </SelectItem>
            <SelectItem value="skip_missed" className="cursor-pointer">
              {t("office.routine.create.skipMissed")}
            </SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground mt-1.5">
          {t("office.routine.create.catchUpHint")}
        </p>
      </div>
      {state.catchUpPolicy === "enqueue_missed_with_cap" && (
        <div className="col-span-2">
          <Label htmlFor="routine-catchup-max">{t("office.routine.create.catchUpMax")}</Label>
          <Input
            id="routine-catchup-max"
            type="number"
            min={1}
            value={state.catchUpMax}
            onChange={(e) => onUpdate({ catchUpMax: Number(e.target.value) || 25 })}
            className="mt-1.5"
          />
          <p className="text-xs text-muted-foreground mt-1.5">
            {t("office.routine.create.catchUpMaxHint")}
          </p>
        </div>
      )}
    </div>
  );
}

function StepSchedule({
  state,
  onUpdate,
  t,
}: {
  state: RoutineFormState;
  onUpdate: (patch: Partial<RoutineFormState>) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="space-y-6">
      <TriggerFields state={state} onUpdate={onUpdate} t={t} />
      <PolicyFields state={state} onUpdate={onUpdate} t={t} />
    </div>
  );
}

function canAdvance(step: number, state: RoutineFormState): boolean {
  if (step === 0) return state.name.trim() !== "" && state.assignee !== "";
  if (step === 2 && state.triggerKind === "cron") return state.cronExpr.trim() !== "";
  return true;
}

function StepContent({
  step,
  state,
  agents,
  onUpdate,
  t,
}: {
  step: number;
  state: RoutineFormState;
  agents: AgentProfile[];
  onUpdate: (patch: Partial<RoutineFormState>) => void;
  t: (key: string) => string;
}) {
  if (step === 0) return <StepDetails state={state} agents={agents} onUpdate={onUpdate} t={t} />;
  if (step === 1) return <StepTaskTemplate state={state} onUpdate={onUpdate} t={t} />;
  return <StepSchedule state={state} onUpdate={onUpdate} t={t} />;
}

export function CreateRoutineDialog({
  open,
  onOpenChange,
  agents,
  onSubmit,
}: CreateRoutineDialogProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [state, setState] = useState<RoutineFormState>(INITIAL_ROUTINE_STATE);
  const update = (patch: Partial<RoutineFormState>) => setState((prev) => ({ ...prev, ...patch }));

  function reset() {
    setState(INITIAL_ROUTINE_STATE);
    setStep(0);
  }

  function handleOpenChange(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  function handleSubmit() {
    onSubmit({
      name: state.name,
      description: state.description,
      taskTitle: state.taskTitle,
      taskDescription: state.taskDesc,
      assigneeAgentProfileId: state.assignee,
      concurrencyPolicy: state.concurrency,
      catchUpPolicy: state.catchUpPolicy,
      catchUpMax: state.catchUpMax,
      triggerKind: state.triggerKind,
      cronExpression: state.cronExpr,
      timezone: state.timezone,
    });
    reset();
  }

  const isLast = step === STEP_COUNT - 1;
  const advanceEnabled = canAdvance(step, state);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("office.routine.create.title")}</DialogTitle>
          <p className="text-sm text-muted-foreground">
            {t("office.routine.create.stepOf")
              .replace("{{current}}", String(step + 1))
              .replace("{{total}}", String(STEP_COUNT))}{" "}
            — {STEP_TITLES[step]}
          </p>
          <StepIndicator current={step} t={t} />
        </DialogHeader>
        <div className="pt-2">
          <StepContent step={step} state={state} agents={agents} onUpdate={update} t={t} />
        </div>
        <DialogFooter className="sm:justify-between">
          <div>
            {step > 0 && (
              <Button
                variant="ghost"
                onClick={() => setStep((s) => s - 1)}
                className="cursor-pointer"
              >
                <IconArrowLeft className="h-4 w-4 mr-1" />
                {t("office.routine.create.back")}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              className="cursor-pointer"
            >
              {t("office.routine.create.cancel")}
            </Button>
            {isLast ? (
              <Button onClick={handleSubmit} disabled={!advanceEnabled} className="cursor-pointer">
                {t("office.routine.create.create")}
              </Button>
            ) : (
              <Button
                onClick={() => setStep((s) => s + 1)}
                disabled={!advanceEnabled}
                className="cursor-pointer"
              >
                {t("office.routine.create.next")}
                <IconArrowRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
