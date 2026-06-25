"use client";

import { useEffect, useState } from "react";
import { IconLoader2 } from "@tabler/icons-react";
import { Badge } from "@kandev/ui/badge";
import { Button } from "@kandev/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@kandev/ui/card";
import { Input } from "@kandev/ui/input";
import { Textarea } from "@kandev/ui/textarea";
import {
  listDesignTemplates,
  createDesignProject,
  type DesignTemplate,
} from "@/lib/design/design-api";
import { stashDesignProjectBrief } from "@/lib/design/design-auto-prompt";
import { cn } from "@/lib/utils";

type DesignTemplatePickerProps = {
  selectedId: string | null;
  onSelect: (template: DesignTemplate | null) => void;
  disabled?: boolean;
};

export function DesignTemplatePicker({
  selectedId,
  onSelect,
  disabled,
}: DesignTemplatePickerProps) {
  const [templates, setTemplates] = useState<DesignTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listDesignTemplates({ cache: "no-store" })
      .then((response) => {
        if (!cancelled) setTemplates(response.templates ?? []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load templates");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <IconLoader2 className="h-4 w-4 animate-spin" />
        Loading templates…
      </div>
    );
  }

  if (error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <button
        type="button"
        disabled={disabled}
        className={cn(
          "cursor-pointer rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent/30",
          selectedId === null && "border-primary bg-accent/20",
        )}
        onClick={() => onSelect(null)}
      >
        <p className="text-sm font-medium">Blank</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Vite + React starter — good for Chart.js or custom pages.
        </p>
      </button>
      {templates.map((template) => (
        <button
          key={template.id}
          type="button"
          disabled={disabled}
          className={cn(
            "cursor-pointer rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent/30",
            selectedId === template.id && "border-primary bg-accent/20",
          )}
          onClick={() => onSelect(template)}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium">{template.name}</p>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {template.stack ? (
                <Badge variant="outline" className="text-[10px] font-normal">
                  {template.stack}
                </Badge>
              ) : null}
              {template.category ? (
                <Badge variant="outline" className="text-[10px] font-normal">
                  {template.category}
                </Badge>
              ) : null}
            </div>
          </div>
          {template.description ? (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
              {template.description}
            </p>
          ) : null}
        </button>
      ))}
    </div>
  );
}

type DesignCreateProjectFormProps = {
  workspaceId: string;
  onCreated: () => void;
};

export function DesignCreateProjectForm({ workspaceId, onCreated }: DesignCreateProjectFormProps) {
  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<DesignTemplate | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed || !workspaceId) return;
    setLoading(true);
    setError(null);
    try {
      const prompt = brief.trim() || trimmed;
      const project = await createDesignProject(workspaceId, {
        name: trimmed,
        templateId: selectedTemplate?.id,
        kind: "website",
        prompt,
      });
      if (brief.trim() && project.id) {
        stashDesignProjectBrief(project.id, brief.trim());
      }
      setName("");
      setBrief("");
      setSelectedTemplate(null);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">New project from template</CardTitle>
        <CardDescription>
          Choose a scaffold, describe what to build, and open the editor with live preview.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <DesignTemplatePicker
          selectedId={selectedTemplate?.id ?? null}
          onSelect={setSelectedTemplate}
          disabled={loading}
        />
        {selectedTemplate?.stack === "dashboard-kit" ? (
          <p className="text-xs text-muted-foreground">
            Data Dashboard uses <strong>dashboard-kit + PlyDB</strong>. Ask to edit{" "}
            <code className="rounded bg-muted px-1">data/dashboards/main.json</code> panels — not
            Chart.js from scratch unless you switch to Blank.
          </p>
        ) : null}
        <Input
          placeholder="Project name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={loading}
        />
        <Textarea
          placeholder="Design brief (optional) — e.g. Add a GMV YoY KPI and a regional sales chart"
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
          rows={3}
          disabled={loading}
        />
        <div className="flex justify-end">
          <Button
            className="cursor-pointer"
            disabled={loading || !name.trim()}
            onClick={() => void handleCreate()}
          >
            {loading ? <IconLoader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Create project
          </Button>
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </CardContent>
    </Card>
  );
}
