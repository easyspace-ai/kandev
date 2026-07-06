"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kandev/ui/dialog";
import { Button } from "@kandev/ui/button";
import { Input } from "@kandev/ui/input";
import { Spinner } from "@kandev/ui/spinner";
import { IconAlertTriangle, IconCircleCheck } from "@tabler/icons-react";
import { resetDatabase } from "@/lib/api/domains/system-api";
import { useSystemJob } from "@/hooks/domains/system/use-system-jobs";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const CONFIRM_TOKEN = "RESET";

function ConfirmView({
  typed,
  onTyped,
  submitting,
  error,
  enabled,
  onCancel,
  onConfirm,
  t,
}: {
  typed: string;
  onTyped: (v: string) => void;
  submitting: boolean;
  error: string | null;
  enabled: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  t: (key: string, opts?: Record<string, unknown>) => string;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <IconAlertTriangle className="h-5 w-5 text-destructive" />
          {t("settings.factoryResetPage.title")}
        </DialogTitle>
        <DialogDescription className="space-y-2">
          <span
            dangerouslySetInnerHTML={{
              __html: t("settings.factoryResetPage.desc", { path: "<data-dir>/backups/" }),
            }}
          />
          <span className="block font-medium text-foreground">
            <span
              dangerouslySetInnerHTML={{ __html: t("settings.factoryResetPage.typeToConfirm") }}
            />
          </span>
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3">
        <Input
          autoFocus
          placeholder={t("settings.factoryResetPage.placeholder")}
          value={typed}
          onChange={(e) => onTyped(e.target.value)}
          disabled={submitting}
          data-testid="system-factory-reset-input"
        />
        {error && (
          <p className="text-xs text-destructive" data-testid="system-factory-reset-error">
            {error}
          </p>
        )}
        {submitting && (
          <div
            className="flex items-center gap-2 text-sm text-muted-foreground"
            data-testid="system-factory-reset-pending"
          >
            <Spinner className="size-4" /> {t("settings.factoryResetPage.wiping")}
          </div>
        )}
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={submitting}
          className="cursor-pointer"
          data-testid="system-factory-reset-cancel"
        >
          {t("settings.factoryResetPage.cancel")}
        </Button>
        <Button
          variant="destructive"
          onClick={onConfirm}
          disabled={!enabled}
          className="cursor-pointer"
          data-testid="system-factory-reset-confirm"
        >
          {t("settings.factoryResetPage.reset")}
        </Button>
      </DialogFooter>
    </>
  );
}

function SuccessView({ onClose, t }: { onClose: () => void; t: (key: string) => string }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <IconCircleCheck className="h-5 w-5 text-emerald-500" />
          {t("settings.factoryResetPage.complete")}
        </DialogTitle>
        <DialogDescription>
          <span>
            Kandev&apos;s data has been wiped. Quit and relaunch the app to start fresh - the
            running backend still holds connections to the now-empty database and will not rebuild
            its caches until you restart. The pre-reset snapshot is available on the Backups page if
            you need to roll back.
          </span>
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button
          variant="outline"
          onClick={onClose}
          className="cursor-pointer"
          data-testid="system-factory-reset-close"
        >
          {t("settings.factoryResetPage.close")}
        </Button>
      </DialogFooter>
    </>
  );
}

export function FactoryResetDialog({ open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [requestPending, setRequestPending] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const job = useSystemJob(jobId);
  const succeeded = job?.state === "succeeded";
  const failed = job?.state === "failed";
  const submitting = requestPending || (jobId !== null && !succeeded && !failed);
  const error = requestError ?? (failed ? (job?.message ?? "Reset failed") : null);
  const enabled = typed === CONFIRM_TOKEN && !submitting && !succeeded;

  const handleClose = (next: boolean) => {
    if (submitting) return;
    if (!next) {
      setTyped("");
      setRequestError(null);
      setJobId(null);
    }
    onOpenChange(next);
  };

  const onConfirm = async () => {
    setRequestPending(true);
    setRequestError(null);
    setJobId(null);
    try {
      const res = await resetDatabase(CONFIRM_TOKEN);
      setJobId(res.job_id);
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : "Reset request failed");
    } finally {
      setRequestPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent data-testid="system-factory-reset-dialog">
        {succeeded ? (
          <SuccessView onClose={() => handleClose(false)} t={t} />
        ) : (
          <ConfirmView
            typed={typed}
            onTyped={setTyped}
            submitting={submitting}
            error={error}
            enabled={enabled}
            onCancel={() => handleClose(false)}
            onConfirm={() => void onConfirm()}
            t={t}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
