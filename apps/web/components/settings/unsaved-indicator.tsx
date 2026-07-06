"use client";

import { useTranslation } from "react-i18next";
import { IconAlertCircle } from "@tabler/icons-react";
import { Button } from "@kandev/ui/button";
import { RequestIndicator } from "@/components/request-indicator";

type UnsavedSaveButtonProps = {
  isDirty: boolean;
  isLoading: boolean;
  status: "idle" | "loading" | "success" | "error";
  onClick: () => void;
  cleanLabel?: string;
  disabled?: boolean;
};

const warningButtonClass = "border-yellow-500/60 text-yellow-500 hover:bg-yellow-500/10";

export function UnsavedChangesBadge() {
  const { t } = useTranslation();
  return <span className="text-xs text-yellow-500">{t("settings.unsaved.unsavedChanges")}</span>;
}

export function UnsavedSaveButton({
  isDirty,
  isLoading,
  status,
  onClick,
  disabled,
  cleanLabel,
}: UnsavedSaveButtonProps) {
  const { t } = useTranslation();
  const label = cleanLabel ?? t("settings.unsaved.save");
  return (
    <Button
      type="button"
      size="default"
      variant={isDirty ? "secondary" : "outline"}
      onClick={onClick}
      disabled={isLoading || Boolean(disabled)}
      className={isDirty ? warningButtonClass : "cursor-pointer"}
    >
      {isDirty && <IconAlertCircle className="h-4 w-4 mr-2" />}
      {isDirty ? t("settings.unsaved.save") : label}
      {status !== "idle" && (
        <span className="ml-2">
          <RequestIndicator status={status} />
        </span>
      )}
    </Button>
  );
}
