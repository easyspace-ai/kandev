"use client";

import { type FormEvent } from "react";
import { Button } from "@kandev/ui/button";
import { Input } from "@kandev/ui/input";
import { Textarea } from "@kandev/ui/textarea";
import type { AppriseFormMode } from "@/components/settings/notifications-settings-actions";

export type AppriseProviderFormProps = {
  mode: AppriseFormMode;
  name: string;
  urls: string;
  onNameChange: (value: string) => void;
  onUrlsChange: (value: string) => void;
  onSubmit: () => void | Promise<void>;
  onCancel: () => void;
  onInput: (event: FormEvent<HTMLTextAreaElement>) => void;
};

export function AppriseProviderForm({
  mode,
  name,
  urls,
  onNameChange,
  onUrlsChange,
  onSubmit,
  onCancel,
  onInput,
  t,
}: AppriseProviderFormProps & { t: (key: string) => string }) {
  return (
    <div className="rounded-lg border border-dashed border-muted p-4 space-y-3">
      <div className="text-base font-medium">{t("settings.notificationsPage.appriseProvider")}</div>
      <Input
        value={name}
        onChange={(event) => onNameChange(event.target.value)}
        placeholder={t("settings.notificationsPage.providerName")}
      />
      <Textarea
        value={urls}
        onChange={(event) => onUrlsChange(event.target.value)}
        onInput={onInput}
        placeholder={t("settings.notificationsPage.serviceUrl")}
        rows={1}
        className="min-h-0 h-auto"
      />
      <div className="flex items-center gap-2">
        <Button className="cursor-pointer" onClick={onSubmit}>
          {mode === "create"
            ? t("settings.notificationsPage.addProvider")
            : t("settings.notificationsPage.done")}
        </Button>
        <Button variant="ghost" className="cursor-pointer" onClick={onCancel}>
          {t("common.actions.cancel")}
        </Button>
      </div>
    </div>
  );
}

export function handleTextareaInput(event: FormEvent<HTMLTextAreaElement>) {
  const t = event.currentTarget;
  t.style.height = "auto";
  t.style.height = `${t.scrollHeight}px`;
}
