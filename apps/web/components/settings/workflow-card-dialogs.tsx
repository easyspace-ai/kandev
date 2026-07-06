import { useTranslation } from "react-i18next";
import { Button } from "@kandev/ui/button";
import { Label } from "@kandev/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kandev/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kandev/ui/select";
import type { Workflow, WorkflowStep } from "@/lib/types/http";

type WorkflowDeleteDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workflowTaskCount: number | null;
  otherWorkflows: Workflow[];
  targetWorkflowId: string;
  setTargetWorkflowId: (id: string) => void;
  targetWorkflowSteps: WorkflowStep[];
  targetStepId: string;
  setTargetStepId: (id: string) => void;
  migrateLoading: boolean;
  deleteLoading: boolean;
  onDelete: () => Promise<void>;
  onMigrateAndDelete: () => Promise<void>;
};

function WorkflowMigrationSelect({
  otherWorkflows,
  targetWorkflowId,
  setTargetWorkflowId,
  targetWorkflowSteps,
  targetStepId,
  setTargetStepId,
  t,
}: {
  otherWorkflows: Workflow[];
  targetWorkflowId: string;
  setTargetWorkflowId: (id: string) => void;
  targetWorkflowSteps: WorkflowStep[];
  targetStepId: string;
  setTargetStepId: (id: string) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="space-y-3 py-2">
      <div className="space-y-2">
        <Label>{t("settings.workflow.targetWorkflow")}</Label>
        <Select value={targetWorkflowId} onValueChange={setTargetWorkflowId}>
          <SelectTrigger>
            <SelectValue placeholder={t("settings.workflow.selectWorkflow")} />
          </SelectTrigger>
          <SelectContent>
            {otherWorkflows.map((w) => (
              <SelectItem key={w.id} value={w.id}>
                {w.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {targetWorkflowSteps.length > 0 && (
        <div className="space-y-2">
          <Label>{t("settings.workflow.targetStep")}</Label>
          <Select value={targetStepId} onValueChange={setTargetStepId}>
            <SelectTrigger>
              <SelectValue placeholder={t("settings.workflow.selectStep")} />
            </SelectTrigger>
            <SelectContent>
              {targetWorkflowSteps.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

export function WorkflowDeleteDialog({
  open,
  onOpenChange,
  workflowTaskCount,
  otherWorkflows,
  targetWorkflowId,
  setTargetWorkflowId,
  targetWorkflowSteps,
  targetStepId,
  setTargetStepId,
  migrateLoading,
  deleteLoading,
  onDelete,
  onMigrateAndDelete,
}: WorkflowDeleteDialogProps) {
  const { t } = useTranslation();
  const hasTasks = workflowTaskCount !== null && workflowTaskCount > 0;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("settings.workflow.deleteWorkflowTitle")}</DialogTitle>
          <DialogDescription>
            {workflowTaskCount !== null && workflowTaskCount > 0
              ? t("settings.workflow.deleteWorkflowDescHasTasks", { count: workflowTaskCount })
              : t("settings.workflow.deleteWorkflowDescNoTasks")}
          </DialogDescription>
        </DialogHeader>
        {hasTasks && otherWorkflows.length > 0 && (
          <WorkflowMigrationSelect
            otherWorkflows={otherWorkflows}
            targetWorkflowId={targetWorkflowId}
            setTargetWorkflowId={setTargetWorkflowId}
            targetWorkflowSteps={targetWorkflowSteps}
            targetStepId={targetStepId}
            setTargetStepId={setTargetStepId}
            t={t}
          />
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            {t("common.actions.cancel")}
          </Button>
          {hasTasks && otherWorkflows.length > 0 && (
            <Button
              type="button"
              onClick={onMigrateAndDelete}
              disabled={!targetWorkflowId || !targetStepId || migrateLoading || deleteLoading}
              className="cursor-pointer"
            >
              {migrateLoading
                ? t("settings.workflow.migrating")
                : t("settings.workflow.migrateAndDelete")}
            </Button>
          )}
          <Button
            type="button"
            variant="destructive"
            onClick={onDelete}
            disabled={deleteLoading || migrateLoading}
            className="cursor-pointer"
          >
            {hasTasks
              ? t("settings.workflow.deleteAndArchiveTasks")
              : t("settings.workflow.deleteWorkflow")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type StepDeleteDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stepTaskCount: number | null;
  stepsForMigration: WorkflowStep[];
  targetStep: string;
  setTargetStep: (id: string) => void;
  loading: boolean;
  onMigrateAndDelete: () => Promise<void>;
  onDeleteAndTasks: () => Promise<void>;
};

export function StepDeleteDialog({
  open,
  onOpenChange,
  stepTaskCount,
  stepsForMigration,
  targetStep,
  setTargetStep,
  loading,
  onMigrateAndDelete,
  onDeleteAndTasks,
}: StepDeleteDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("settings.workflow.deleteStepTitle")}</DialogTitle>
          <DialogDescription>
            {t("settings.workflow.deleteStepDesc", {
              count: stepTaskCount,
              migrationHint:
                stepsForMigration.length > 0
                  ? t("settings.workflow.deleteStepDescMigration")
                  : t("settings.workflow.deleteStepDescNoMigration"),
            })}
          </DialogDescription>
        </DialogHeader>
        {stepsForMigration.length > 0 && (
          <div className="space-y-2 py-2">
            <Label>{t("settings.workflow.targetStep")}</Label>
            <Select value={targetStep} onValueChange={setTargetStep}>
              <SelectTrigger>
                <SelectValue placeholder={t("settings.workflow.selectStep")} />
              </SelectTrigger>
              <SelectContent>
                {stepsForMigration.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="cursor-pointer"
          >
            {t("common.actions.cancel")}
          </Button>
          {stepsForMigration.length > 0 && (
            <Button
              type="button"
              onClick={onMigrateAndDelete}
              disabled={!targetStep || loading}
              className="cursor-pointer"
            >
              {loading
                ? t("settings.workflow.migrating")
                : t("settings.workflow.migrateAndDeleteStep")}
            </Button>
          )}
          <Button
            type="button"
            variant="destructive"
            onClick={onDeleteAndTasks}
            disabled={loading}
            className="cursor-pointer"
          >
            {t("settings.workflow.deleteStepAndTasks")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
