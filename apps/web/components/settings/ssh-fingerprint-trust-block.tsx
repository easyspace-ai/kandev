"use client";

import { useTranslation } from "react-i18next";

// Trust-confirmation block shown under the SSH test result. Disabled when the
// caller's last test ran against a different form, to keep stale fingerprints
// from being trusted for a new target.
export function FingerprintTrustBlock({
  fingerprint,
  currentlyPinned,
  trust,
  resultStale,
  onTrustChange,
}: {
  fingerprint: string;
  currentlyPinned?: string;
  trust: boolean;
  resultStale: boolean;
  onTrustChange: (v: boolean) => void;
}) {
  const { t } = useTranslation();
  const fingerprintChanged = !!currentlyPinned && currentlyPinned !== fingerprint;
  return (
    <div className="mt-3 space-y-2">
      <div className="text-xs">
        <span className="text-muted-foreground">{t("settings.sshFingerprint.observed")} </span>
        <code data-testid="ssh-fingerprint-observed" className="font-mono">
          {fingerprint}
        </code>
      </div>
      {fingerprintChanged && (
        <p data-testid="ssh-fingerprint-change-warning" className="text-xs text-amber-600">
          {t("settings.sshFingerprint.changedWarning")}
        </p>
      )}
      {resultStale && (
        <p data-testid="ssh-test-result-stale" className="text-xs text-amber-600">
          {t("settings.sshFingerprint.staleWarning")}
        </p>
      )}
      <label
        className={
          "flex items-start gap-2 text-sm " +
          (resultStale ? "cursor-not-allowed text-muted-foreground" : "cursor-pointer")
        }
      >
        <input
          type="checkbox"
          data-testid="ssh-trust-checkbox"
          checked={trust}
          disabled={resultStale}
          onChange={(e) => onTrustChange(e.target.checked)}
          className={"mt-0.5 " + (resultStale ? "cursor-not-allowed" : "cursor-pointer")}
        />
        <span>
          <strong>{t("settings.sshFingerprint.trustHost")}</strong>{" "}
          {t("settings.sshFingerprint.trustDesc")}
        </span>
      </label>
    </div>
  );
}
