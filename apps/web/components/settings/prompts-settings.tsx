"use client";

import { useCallback, useMemo, useRef, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { IconEdit, IconTrash, IconLock } from "@tabler/icons-react";
import { Button } from "@kandev/ui/button";
import { Badge } from "@kandev/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kandev/ui/dialog";
import { Input } from "@kandev/ui/input";
import { Textarea } from "@kandev/ui/textarea";
import { SettingsPageTemplate } from "@/components/settings/settings-page-template";
import { useToast } from "@/components/toast-provider";
import { useCustomPrompts } from "@/hooks/domains/settings/use-custom-prompts";
import { useAppStore } from "@/components/state-provider";
import { createPrompt, deletePrompt, updatePrompt } from "@/lib/api";
import { useRequest } from "@/lib/http/use-request";
import type { CustomPrompt } from "@/lib/types/http";

const defaultFormState = {
  name: "",
  content: "",
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Request failed";
}

type PromptFormState = typeof defaultFormState;

type PromptCreateFormProps = {
  formState: PromptFormState;
  onFormChange: (patch: Partial<PromptFormState>) => void;
  onSubmit: () => void;
  onCancel: () => void;
  isValid: boolean;
  isBusy: boolean;
};

function PromptCreateForm({
  formState,
  onFormChange,
  onSubmit,
  onCancel,
  isValid,
  isBusy,
}: PromptCreateFormProps) {
  const { t } = useTranslation();
  return (
    <div
      className="rounded-lg border border-border/70 bg-background p-4 space-y-3"
      data-testid="prompt-create-form"
    >
      <div className="text-sm font-medium text-foreground">{t("settings.prompts.addPrompt")}</div>
      <Input
        value={formState.name}
        onChange={(event) => onFormChange({ name: event.target.value })}
        placeholder={t("settings.prompts.promptName")}
        data-testid="prompt-name-input"
      />
      <Textarea
        value={formState.content}
        onChange={(event) => onFormChange({ content: event.target.value })}
        placeholder={t("settings.prompts.promptContent")}
        rows={5}
        className="resize-y max-h-60 overflow-auto"
        data-testid="prompt-content-input"
      />
      <div className="flex items-center gap-2">
        <Button onClick={onSubmit} disabled={!isValid || isBusy} data-testid="prompt-submit">
          {t("settings.prompts.addPrompt")}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={isBusy}>
          {t("settings.prompts.cancel")}
        </Button>
      </div>
    </div>
  );
}

type PromptListItemProps = {
  prompt: CustomPrompt;
  isEditing: boolean;
  editingRef: React.RefObject<HTMLDivElement | null>;
  formState: PromptFormState;
  onFormChange: (patch: Partial<PromptFormState>) => void;
  onStartEditing: (prompt: CustomPrompt) => void;
  onOpenDelete: (prompt: CustomPrompt) => void;
  onUpdate: () => void;
  onCancel: () => void;
  isValid: boolean;
  isBusy: boolean;
  showCreate: boolean;
};

function PromptListItem({
  prompt,
  isEditing,
  editingRef,
  formState,
  onFormChange,
  onStartEditing,
  onOpenDelete,
  onUpdate,
  onCancel,
  isValid,
  isBusy,
  showCreate,
}: PromptListItemProps) {
  const { t } = useTranslation();
  const getPromptPreview = (content: string) => {
    return content.split(/\r?\n/)[0] ?? "";
  };

  return (
    <div
      className="rounded-lg border border-border/70 bg-background p-4 flex flex-col gap-3"
      ref={isEditing ? editingRef : null}
      data-testid="prompt-list-item"
      data-prompt-name={prompt.name}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="text-sm font-medium text-foreground">@{prompt.name}</div>
          {prompt.builtin && (
            <Badge variant="secondary" className="text-xs">
              <IconLock className="h-3 w-3 mr-1" />
              {t("settings.prompts.builtIn")}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onStartEditing(prompt)}
            disabled={isBusy || showCreate}
            className="cursor-pointer"
            data-testid="prompt-edit-button"
          >
            <IconEdit className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onOpenDelete(prompt)}
            disabled={isBusy}
            className="cursor-pointer"
          >
            <IconTrash className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {isEditing ? (
        <div className="space-y-3">
          <Input
            value={formState.name}
            onChange={(event) => onFormChange({ name: event.target.value })}
            placeholder={t("settings.prompts.promptName")}
            data-testid="prompt-name-input"
          />
          <Textarea
            value={formState.content}
            onChange={(event) => onFormChange({ content: event.target.value })}
            placeholder={t("settings.prompts.promptContent")}
            rows={5}
            className="resize-y max-h-60 overflow-auto"
            data-testid="prompt-content-input"
          />
          <div className="flex items-center gap-2">
            <Button onClick={onUpdate} disabled={!isValid || isBusy} data-testid="prompt-submit">
              {t("settings.prompts.saveChanges")}
            </Button>
            <Button variant="ghost" onClick={onCancel} disabled={isBusy}>
              {t("settings.prompts.cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground whitespace-pre-wrap">
          <div className="truncate">{getPromptPreview(prompt.content)}</div>
        </div>
      )}
    </div>
  );
}

type PromptListContentProps = {
  promptsLoaded: boolean;
  prompts: CustomPrompt[];
  editingId: string | null;
  editingRef: React.RefObject<HTMLDivElement | null>;
  formState: PromptFormState;
  onFormChange: (patch: Partial<PromptFormState>) => void;
  onStartEditing: (prompt: CustomPrompt) => void;
  onOpenDelete: (prompt: CustomPrompt) => void;
  onUpdate: () => void;
  onCancel: () => void;
  isValid: boolean;
  isBusy: boolean;
  showCreate: boolean;
};

function PromptListContent({
  promptsLoaded,
  prompts,
  editingId,
  editingRef,
  formState,
  onFormChange,
  onStartEditing,
  onOpenDelete,
  onUpdate,
  onCancel,
  isValid,
  isBusy,
  showCreate,
}: PromptListContentProps) {
  const { t } = useTranslation();
  if (!promptsLoaded) {
    return (
      <div className="rounded-lg border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
        {t("settings.prompts.loadingPrompts")}
      </div>
    );
  }
  if (prompts.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
        {t("settings.prompts.noPrompts")}
      </div>
    );
  }
  return (
    <>
      {prompts.map((prompt: CustomPrompt) => (
        <PromptListItem
          key={prompt.id}
          prompt={prompt}
          isEditing={editingId === prompt.id}
          editingRef={editingRef}
          formState={formState}
          onFormChange={onFormChange}
          onStartEditing={onStartEditing}
          onOpenDelete={onOpenDelete}
          onUpdate={onUpdate}
          onCancel={onCancel}
          isValid={isValid}
          isBusy={isBusy}
          showCreate={showCreate}
        />
      ))}
    </>
  );
}

type DeletePromptDialogProps = {
  deleteTarget: CustomPrompt | null;
  onClose: () => void;
  onConfirm: () => void;
  isBusy: boolean;
};

function DeletePromptDialog({ deleteTarget, onClose, onConfirm, isBusy }: DeletePromptDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={Boolean(deleteTarget)}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("settings.prompts.deleteTitle")}</DialogTitle>
          <DialogDescription>
            {t("settings.prompts.deleteDesc", { name: deleteTarget?.name ?? "this prompt" })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("settings.prompts.cancel")}
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={isBusy}>
            {t("settings.prompts.deleteConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function usePromptsState() {
  const { loaded: promptsLoaded } = useCustomPrompts();
  const prompts = useAppStore((state) => state.prompts.items);
  const setPrompts = useAppStore((state) => state.setPrompts);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [formState, setFormState] = useState(defaultFormState);
  const editingRef = useRef<HTMLDivElement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomPrompt | null>(null);
  return {
    promptsLoaded,
    prompts,
    setPrompts,
    editingId,
    setEditingId,
    showCreate,
    setShowCreate,
    formState,
    setFormState,
    editingRef,
    deleteTarget,
    setDeleteTarget,
  };
}

function usePromptsActions(state: ReturnType<typeof usePromptsState>) {
  const { t } = useTranslation();
  const {
    prompts,
    setPrompts,
    editingId,
    setEditingId,
    setShowCreate,
    setFormState,
    setDeleteTarget,
    deleteTarget,
    formState,
  } = state;
  const { toast } = useToast();

  const resetForm = useCallback(() => {
    setEditingId(null);
    setShowCreate(false);
    setFormState(defaultFormState);
  }, [setEditingId, setShowCreate, setFormState]);

  const applyPrompts = useCallback(
    (next: CustomPrompt[]) => {
      setPrompts([...next].sort((a, b) => a.name.localeCompare(b.name)));
    },
    [setPrompts],
  );

  const isValid = useMemo(
    () => Boolean(formState.name.trim() && formState.content.trim()),
    [formState],
  );

  const createRequest = useRequest(async (s: typeof defaultFormState) => {
    const prompt = await createPrompt(
      { name: s.name.trim(), content: s.content.trim() },
      { cache: "no-store" },
    );
    applyPrompts([...prompts, prompt]);
    resetForm();
  });

  const updateRequest = useRequest(async (id: string, s: typeof defaultFormState) => {
    const updated = await updatePrompt(
      id,
      { name: s.name.trim(), content: s.content.trim() },
      { cache: "no-store" },
    );
    applyPrompts(prompts.map((p: CustomPrompt) => (p.id === id ? updated : p)));
    resetForm();
  });

  const deleteRequest = useRequest(async (id: string) => {
    await deletePrompt(id, { cache: "no-store" });
    applyPrompts(prompts.filter((p: CustomPrompt) => p.id !== id));
    if (editingId === id) resetForm();
  });

  const isBusy = createRequest.isLoading || updateRequest.isLoading || deleteRequest.isLoading;
  const toastError = (title: string) => (err: unknown) =>
    toast({ title, description: errorMessage(err), variant: "error" });
  const handleCreate = () => {
    if (!isValid || isBusy) return;
    createRequest.run(formState).catch(toastError(t("settings.prompts.createFailed")));
  };
  const handleUpdate = () => {
    if (!isValid || isBusy || !editingId) return;
    updateRequest.run(editingId, formState).catch(toastError(t("settings.prompts.saveFailed")));
  };
  const startEditing = (prompt: CustomPrompt) => {
    setEditingId(prompt.id);
    setShowCreate(false);
    setFormState({ name: prompt.name, content: prompt.content });
  };
  const startCreate = () => {
    setEditingId(null);
    setShowCreate(true);
    setFormState(defaultFormState);
  };
  const openDeleteDialog = (prompt: CustomPrompt) => {
    setDeleteTarget(prompt);
  };
  const closeDeleteDialog = () => {
    setDeleteTarget(null);
  };
  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteRequest.run(deleteTarget.id).catch(toastError(t("settings.prompts.deleteFailed")));
    closeDeleteDialog();
  };

  return {
    resetForm,
    isValid,
    isBusy,
    handleCreate,
    handleUpdate,
    startEditing,
    startCreate,
    openDeleteDialog,
    closeDeleteDialog,
    confirmDelete,
  };
}

export function PromptsSettings() {
  const { t } = useTranslation();
  const state = usePromptsState();
  const {
    editingId,
    showCreate,
    formState,
    setFormState,
    editingRef,
    deleteTarget,
    promptsLoaded,
    prompts,
  } = state;
  const {
    isValid,
    isBusy,
    handleCreate,
    handleUpdate,
    startEditing,
    startCreate,
    openDeleteDialog,
    closeDeleteDialog,
    confirmDelete,
    resetForm,
  } = usePromptsActions(state);
  const isEditing = Boolean(editingId);

  useEffect(() => {
    if (!editingId) return;
    editingRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [editingId, editingRef]);

  return (
    <SettingsPageTemplate
      title={t("settings.prompts.title")}
      description={t("settings.prompts.description")}
      isDirty={false}
      saveStatus="idle"
      onSave={() => undefined}
      showSaveButton={false}
    >
      <div className="rounded-lg border border-border/70 bg-muted/30 p-4 text-xs text-muted-foreground">
        {t("settings.prompts.usageHint")}
      </div>
      <div className="space-y-6 mt-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium text-foreground">
            {t("settings.prompts.customPrompts")}
          </div>
          <Button
            onClick={startCreate}
            disabled={isBusy || isEditing || showCreate}
            data-testid="prompt-create-button"
          >
            {t("settings.prompts.addPrompt")}
          </Button>
        </div>

        {showCreate && (
          <PromptCreateForm
            formState={formState}
            onFormChange={(patch) => setFormState((prev) => ({ ...prev, ...patch }))}
            onSubmit={handleCreate}
            onCancel={resetForm}
            isValid={isValid}
            isBusy={isBusy}
          />
        )}

        <div className="space-y-3">
          <PromptListContent
            promptsLoaded={promptsLoaded}
            prompts={prompts}
            editingId={editingId}
            editingRef={editingRef}
            formState={formState}
            onFormChange={(patch) => setFormState((prev) => ({ ...prev, ...patch }))}
            onStartEditing={startEditing}
            onOpenDelete={openDeleteDialog}
            onUpdate={handleUpdate}
            onCancel={resetForm}
            isValid={isValid}
            isBusy={isBusy}
            showCreate={showCreate}
          />
        </div>
      </div>
      <DeletePromptDialog
        deleteTarget={deleteTarget}
        onClose={closeDeleteDialog}
        onConfirm={confirmDelete}
        isBusy={isBusy}
      />
    </SettingsPageTemplate>
  );
}
