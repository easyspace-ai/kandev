"use client";

import { type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import { Badge } from "@kandev/ui/badge";
import { AgentLogo } from "@/components/agent-logo";
import { InlineSecretSelect } from "@/components/settings/profile-edit/inline-secret-select";
import type { RemoteAuthSpec, RemoteAuthMethod } from "@/lib/api/domains/settings-api";
import type { SecretListItem } from "@/lib/types/http-secrets";

type AuthChoice = "files" | "env" | "gh_cli_token" | "none";

const RADIO_LABEL_BASE =
  "flex w-full items-start gap-3 rounded-md border p-3 text-left cursor-pointer transition-colors";
const SELECTED_BORDER = "border-primary bg-primary/5";
const DEFAULT_BORDER = "border-border";
const OPTION_DOT_BASE =
  "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border";

const AGENT_LOGO_IDS = new Set(["claude_code", "auggie", "codex", "gemini", "copilot", "amp"]);

function getSpecMethods(spec: RemoteAuthSpec): RemoteAuthMethod[] {
  return Array.isArray(spec.methods) ? spec.methods : [];
}

export function initialChoice(opts: {
  fileMethod: RemoteAuthMethod | undefined;
  envMethod: RemoteAuthMethod | undefined;
  ghTokenMethod: RemoteAuthMethod | undefined;
  selectedIds: Set<string>;
  envSecretId: string | null;
}): AuthChoice {
  if (opts.ghTokenMethod && opts.selectedIds.has(opts.ghTokenMethod.method_id))
    return "gh_cli_token";
  if (opts.fileMethod && opts.selectedIds.has(opts.fileMethod.method_id)) return "files";
  if (opts.envMethod && (opts.selectedIds.has(opts.envMethod.method_id) || opts.envSecretId))
    return "env";
  return "none";
}

export function setMethodSelected(selectedIds: Set<string>, methodId: string, selected: boolean) {
  if (selected) {
    selectedIds.add(methodId);
    return;
  }
  selectedIds.delete(methodId);
}

export function AuthStatusBadge({
  choice,
  hasSecret,
  t,
}: {
  choice: AuthChoice;
  hasSecret: boolean;
  t: (key: string) => string;
}) {
  if (choice === "env" && hasSecret) {
    return (
      <Badge variant="default" className="bg-green-600 text-[10px] px-1.5 py-0">
        {t("settings.profileEdit.configuredBadge")}
      </Badge>
    );
  }
  if (choice === "files") {
    return (
      <Badge variant="default" className="bg-green-600 text-[10px] px-1.5 py-0">
        {t("settings.profileEdit.filesSelected")}
      </Badge>
    );
  }
  if (choice === "gh_cli_token") {
    return (
      <Badge variant="default" className="bg-green-600 text-[10px] px-1.5 py-0">
        {t("settings.profileEdit.autoDetect")}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
      {t("settings.profileEdit.notConfigured")}
    </Badge>
  );
}

function AuthOptionButton({
  selected,
  onSelect,
  label,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onClick={onSelect}
      className={`${RADIO_LABEL_BASE} ${selected ? SELECTED_BORDER : DEFAULT_BORDER}`}
    >
      <span
        aria-hidden="true"
        className={`${OPTION_DOT_BASE} ${selected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/80"}`}
      >
        {selected && <span className="size-2 rounded-full bg-current" />}
      </span>
      {children}
    </button>
  );
}

function GhTokenOption({
  method,
  isSelected,
  onSelect,
}: {
  method: RemoteAuthMethod;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <AuthOptionButton
      selected={isSelected}
      onSelect={onSelect}
      label={method.label ?? "Copy token from local CLI"}
    >
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{method.label ?? "Copy token from local CLI"}</span>
        {method.setup_hint && (
          <div className="markdown-body text-xs text-muted-foreground [&_p]:m-0">
            <ReactMarkdown>{method.setup_hint}</ReactMarkdown>
          </div>
        )}
      </div>
    </AuthOptionButton>
  );
}

function FileOption({
  method,
  isSelected,
  filesAvailable,
  onSelect,
}: {
  method: RemoteAuthMethod;
  isSelected: boolean;
  filesAvailable: boolean;
  onSelect: () => void;
}) {
  const filesLabel = method.source_files?.join(", ") ?? "";
  return (
    <AuthOptionButton
      selected={isSelected}
      onSelect={onSelect}
      label={method.label ?? "Copy auth files"}
    >
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{method.label ?? "Copy auth files"}</span>
        <span className="text-xs text-muted-foreground">
          {filesLabel}
          {!filesAvailable && " — files not found on this machine"}
        </span>
      </div>
    </AuthOptionButton>
  );
}

function EnvOption({
  method,
  isSelected,
  secretId,
  onSecretIdChange,
  secrets,
  onSelect,
}: {
  method: RemoteAuthMethod;
  isSelected: boolean;
  secretId: string | null;
  onSecretIdChange: (id: string | null) => void;
  secrets: SecretListItem[];
  onSelect: () => void;
}) {
  return (
    <div>
      <AuthOptionButton selected={isSelected} onSelect={onSelect} label="Provide secret">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">Provide secret</span>
          <span className="text-xs text-muted-foreground">
            Set <code className="text-[11px] bg-muted px-1 rounded">{method.env_var}</code> via a
            stored secret
          </span>
          {method.setup_hint && (
            <div className="markdown-body text-xs text-muted-foreground [&_p]:m-0">
              <ReactMarkdown>{method.setup_hint}</ReactMarkdown>
            </div>
          )}
        </div>
      </AuthOptionButton>
      {isSelected && (
        <div className="pl-7 pt-2">
          <InlineSecretSelect
            secretId={secretId}
            onSecretIdChange={onSecretIdChange}
            secrets={secrets}
            placeholder="Select or create a secret..."
          />
        </div>
      )}
    </div>
  );
}

function EnvOnlySection({
  envMethod,
  secretId,
  onSecretIdChange,
  secrets,
}: {
  envMethod: RemoteAuthMethod;
  secretId: string | null;
  onSecretIdChange: (id: string | null) => void;
  secrets: SecretListItem[];
}) {
  return (
    <>
      {envMethod.setup_hint && (
        <div className="markdown-body text-xs text-muted-foreground [&_p]:m-0">
          <ReactMarkdown>{envMethod.setup_hint}</ReactMarkdown>
        </div>
      )}
      <InlineSecretSelect
        secretId={secretId}
        onSecretIdChange={onSecretIdChange}
        secrets={secrets}
        label={envMethod.env_var}
        placeholder="Select or create a secret..."
      />
    </>
  );
}

function AuthChoiceRadio({
  choice,
  onChoiceChange,
  fileMethod,
  envMethod,
  ghTokenMethod,
  secretId,
  onSecretIdChange,
  secrets,
}: {
  choice: AuthChoice;
  onChoiceChange: (v: AuthChoice) => void;
  fileMethod?: RemoteAuthMethod;
  envMethod?: RemoteAuthMethod;
  ghTokenMethod?: RemoteAuthMethod;
  secretId: string | null;
  onSecretIdChange: (id: string | null) => void;
  secrets: SecretListItem[];
}) {
  return (
    <div role="radiogroup" aria-label="Remote auth method" className="grid gap-0">
      {ghTokenMethod && (
        <GhTokenOption
          method={ghTokenMethod}
          isSelected={choice === "gh_cli_token"}
          onSelect={() => onChoiceChange("gh_cli_token")}
        />
      )}
      {fileMethod && (
        <FileOption
          method={fileMethod}
          isSelected={choice === "files"}
          filesAvailable={fileMethod.has_local_files ?? false}
          onSelect={() => onChoiceChange("files")}
        />
      )}
      {envMethod?.env_var && (
        <EnvOption
          method={envMethod}
          isSelected={choice === "env"}
          secretId={secretId}
          onSecretIdChange={onSecretIdChange}
          secrets={secrets}
          onSelect={() => onChoiceChange("env")}
        />
      )}
    </div>
  );
}

export function AuthSection({
  spec,
  selectedIds,
  onCredentialsChange,
  envSecretId,
  onMethodSecretChange,
  secrets,
}: {
  spec: RemoteAuthSpec;
  selectedIds: Set<string>;
  onCredentialsChange: (ids: string[]) => void;
  envSecretId: string | null;
  onMethodSecretChange: (methodId: string, secretId: string | null) => void;
  secrets: SecretListItem[];
  t: (key: string) => string;
}) {
  const methods = getSpecMethods(spec);
  const envMethod = methods.find((m) => m.type === "env");
  const fileMethod = methods.find((m) => m.type === "files");
  const ghTokenMethod = methods.find((m) => m.type === "gh_cli_token");
  const hasOnlyEnv = envMethod && !fileMethod && !ghTokenMethod;
  const choice: AuthChoice = initialChoice({
    fileMethod,
    envMethod,
    ghTokenMethod,
    selectedIds,
    envSecretId,
  });
  const handleChoice = (value: AuthChoice) => {
    const nextSelectedIds = new Set(selectedIds);
    if (fileMethod) setMethodSelected(nextSelectedIds, fileMethod.method_id, value === "files");
    if (ghTokenMethod)
      setMethodSelected(nextSelectedIds, ghTokenMethod.method_id, value === "gh_cli_token");
    if (envMethod) {
      setMethodSelected(nextSelectedIds, envMethod.method_id, value === "env");
      if (value !== "env") onMethodSecretChange(envMethod.method_id, null);
    }
    onCredentialsChange([...nextSelectedIds]);
  };
  const showLogo = AGENT_LOGO_IDS.has(spec.id);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-2">
        {showLogo && <AgentLogo agentName={spec.id} size={18} />}
        <span className="font-medium text-sm">{spec.display_name}</span>
        <AuthStatusBadge choice={choice} hasSecret={!!envSecretId} />
      </div>
      {hasOnlyEnv && envMethod ? (
        <EnvOnlySection
          envMethod={envMethod}
          secretId={envSecretId}
          onSecretIdChange={(sid) => onMethodSecretChange(envMethod.method_id, sid)}
          secrets={secrets}
        />
      ) : (
        <AuthChoiceRadio
          choice={choice}
          onChoiceChange={handleChoice}
          fileMethod={fileMethod}
          envMethod={envMethod}
          ghTokenMethod={ghTokenMethod}
          secretId={envSecretId}
          onSecretIdChange={(sid) => {
            if (envMethod) onMethodSecretChange(envMethod.method_id, sid);
          }}
          secrets={secrets}
        />
      )}
    </div>
  );
}
