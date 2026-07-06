"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { IconLoader2 } from "@tabler/icons-react";
import { Badge } from "@kandev/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@kandev/ui/card";
import { Input } from "@kandev/ui/input";
import { Label } from "@kandev/ui/label";
import { RadioGroup, RadioGroupItem } from "@kandev/ui/radio-group";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@kandev/ui/accordion";
import { listRemoteCredentials, type RemoteAuthSpec } from "@/lib/api/domains/settings-api";
import type { SecretListItem } from "@/lib/types/http-secrets";
import { AuthSection } from "@/components/settings/profile-edit/remote-auth-components";

export type GitIdentityMode = "local" | "override";
export type GitIdentityState = {
  userName: string;
  userEmail: string;
  detected: boolean;
};

const RADIO_LABEL_BASE =
  "flex w-full items-start gap-3 rounded-md border p-3 text-left cursor-pointer transition-colors";
const SELECTED_BORDER = "border-primary bg-primary/5";
const DEFAULT_BORDER = "border-border";
const RADIO_ITEM_CLASS =
  "mt-0.5 border border-muted-foreground/80 data-[state=checked]:border-primary";

type RemoteCredentialsCardProps = {
  isRemote: boolean;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  agentEnvVars: Record<string, string | null>;
  onAgentEnvVarChange: (methodId: string, secretId: string | null) => void;
  secrets: SecretListItem[];
  gitIdentityMode: GitIdentityMode;
  onGitIdentityModeChange: (mode: GitIdentityMode) => void;
  gitUserName: string;
  gitUserEmail: string;
  onGitUserNameChange: (value: string) => void;
  onGitUserEmailChange: (value: string) => void;
  localGitIdentity: GitIdentityState;
};

function getSpecMethods(spec: RemoteAuthSpec) {
  return Array.isArray(spec.methods) ? spec.methods : [];
}

export function RemoteCredentialsCard({
  isRemote,
  selectedIds,
  onChange,
  agentEnvVars,
  onAgentEnvVarChange,
  secrets,
  gitIdentityMode,
  onGitIdentityModeChange,
  gitUserName,
  gitUserEmail,
  onGitUserNameChange,
  onGitUserEmailChange,
  localGitIdentity,
}: RemoteCredentialsCardProps) {
  const { t } = useTranslation();
  const [authSpecs, setAuthSpecs] = useState<RemoteAuthSpec[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listRemoteCredentials()
      .then((res) => setAuthSpecs(res.auth_specs ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const selectedSet = new Set(selectedIds);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.profileEdit.remoteCredentials")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <IconLoader2 className="h-4 w-4 animate-spin" />
            {t("settings.profileEdit.loadingCredentials")}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("settings.profileEdit.remoteCredentials")}</CardTitle>
        <CardDescription>{t("settings.profileEdit.remoteCredentialsDesc")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {authSpecs.length > 0 || isRemote ? (
          <Accordion type="multiple">
            {isRemote && (
              <GitIdentityAccordionItem
                mode={gitIdentityMode}
                onModeChange={onGitIdentityModeChange}
                gitUserName={gitUserName}
                gitUserEmail={gitUserEmail}
                onGitUserNameChange={onGitUserNameChange}
                onGitUserEmailChange={onGitUserEmailChange}
                localGitIdentity={localGitIdentity}
                t={t}
              />
            )}
            {authSpecs.map((spec) => {
              const methods = getSpecMethods(spec);
              const envMethod = methods.find((m) => m.type === "env");
              return (
                <AccordionItem key={spec.id} value={spec.id}>
                  <AuthSection
                    spec={spec}
                    selectedIds={selectedSet}
                    onCredentialsChange={onChange}
                    envSecretId={envMethod ? (agentEnvVars[envMethod.method_id] ?? null) : null}
                    onMethodSecretChange={onAgentEnvVarChange}
                    secrets={secrets}
                    t={t}
                  />
                </AccordionItem>
              );
            })}
          </Accordion>
        ) : (
          <p className="text-sm text-muted-foreground">{t("settings.profileEdit.noCredentials")}</p>
        )}
      </CardContent>
    </Card>
  );
}

function GitIdentityAccordionItem({
  mode,
  onModeChange,
  gitUserName,
  gitUserEmail,
  onGitUserNameChange,
  onGitUserEmailChange,
  localGitIdentity,
  t,
}: {
  mode: GitIdentityMode;
  onModeChange: (mode: GitIdentityMode) => void;
  gitUserName: string;
  gitUserEmail: string;
  onGitUserNameChange: (value: string) => void;
  onGitUserEmailChange: (value: string) => void;
  localGitIdentity: GitIdentityState;
  t: (key: string) => string;
}) {
  const isLocalAutoDetected = mode === "local" && localGitIdentity.detected;
  let badgeLabel = t("settings.profileEdit.custom");
  if (isLocalAutoDetected) {
    badgeLabel = t("settings.profileEdit.autoDetect");
  } else if (mode === "local") {
    badgeLabel = t("settings.profileEdit.notConfigured");
  }
  const localIdentityDescription = localGitIdentity.detected
    ? `${localGitIdentity.userName} <${localGitIdentity.userEmail}>`
    : "Local git user.name/user.email not detected on this machine";
  const badgeClassName = isLocalAutoDetected
    ? "bg-green-600 text-[10px] px-1.5 py-0"
    : "text-[10px] px-1.5 py-0";
  const badgeVariant = isLocalAutoDetected ? "default" : "secondary";

  return (
    <AccordionItem value="git_identity">
      <AccordionTrigger>
        <div className="flex items-center gap-2 flex-1">
          <span className="font-medium text-sm">{t("settings.profileEdit.gitIdentityRemote")}</span>
          <Badge variant={badgeVariant} className={badgeClassName}>
            {badgeLabel}
          </Badge>
        </div>
      </AccordionTrigger>
      <AccordionContent className="h-auto">
        <div className="space-y-3 text-sm">
          <p className="text-xs text-muted-foreground">
            {t("settings.profileEdit.gitIdentityDescRemote")}
          </p>
          <RadioGroup
            value={mode}
            onValueChange={(value) => onModeChange(value as GitIdentityMode)}
            className="gap-2"
          >
            <label
              className={`${RADIO_LABEL_BASE} ${mode === "local" ? SELECTED_BORDER : DEFAULT_BORDER}`}
            >
              <RadioGroupItem
                value="local"
                disabled={!localGitIdentity.detected}
                className={RADIO_ITEM_CLASS}
              />
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">
                  {t("settings.profileEdit.useLocalGitConfig")}
                </span>
                <span className="text-xs text-muted-foreground">{localIdentityDescription}</span>
              </div>
            </label>
            <label
              className={`${RADIO_LABEL_BASE} ${mode === "override" ? SELECTED_BORDER : DEFAULT_BORDER}`}
            >
              <RadioGroupItem value="override" className={RADIO_ITEM_CLASS} />
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">
                  {t("settings.profileEdit.overrideIdentity")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t("settings.profileEdit.overrideIdentityDesc")}
                </span>
              </div>
            </label>
          </RadioGroup>
          {mode === "override" && (
            <OverrideIdentityFields
              gitUserName={gitUserName}
              gitUserEmail={gitUserEmail}
              onGitUserNameChange={onGitUserNameChange}
              onGitUserEmailChange={onGitUserEmailChange}
            />
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

function OverrideIdentityFields({
  gitUserName,
  gitUserEmail,
  onGitUserNameChange,
  onGitUserEmailChange,
}: {
  gitUserName: string;
  gitUserEmail: string;
  onGitUserNameChange: (value: string) => void;
  onGitUserEmailChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="remote-git-user-name">Git User Name</Label>
        <Input
          id="remote-git-user-name"
          value={gitUserName}
          onChange={(e) => onGitUserNameChange(e.target.value)}
          placeholder="Jane Developer"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="remote-git-user-email">Git User Email</Label>
        <Input
          id="remote-git-user-email"
          value={gitUserEmail}
          onChange={(e) => onGitUserEmailChange(e.target.value)}
          placeholder="jane@example.com"
        />
      </div>
    </div>
  );
}
