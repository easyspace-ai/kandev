"use client";

import { useCallback, useEffect, useState } from "react";
import { IconLoader2, IconX } from "@tabler/icons-react";
import { Button } from "@kandev/ui/button";
import { Input } from "@kandev/ui/input";
import { Label } from "@kandev/ui/label";
import { Textarea } from "@kandev/ui/textarea";
import type { DashboardPanel, DashboardSpec } from "@/lib/design/dashboard-types";
import { getDesignDashboard, putDesignDashboard } from "@/lib/design/design-api";
import { queryDesignData } from "@/lib/design/data-client";

interface DesignPanelEditorProps {
  projectId: string;
  workspaceId: string;
  panelId: string;
  onClose: () => void;
  onSaved?: () => void;
}

function resolveBindingKind(binding: DashboardPanel["binding"]): string {
  if (binding.kind) return binding.kind;
  if (binding.model) return "model";
  if (binding.transformPath) return "transform";
  if (binding.catalog) return "catalog";
  return "inline-sql";
}

function normalizePanelForSave(panel: DashboardPanel): DashboardPanel {
  const query = panel.query.trim();
  if (!panel.binding) return { ...panel, query };
  const kind = resolveBindingKind(panel.binding);
  return {
    ...panel,
    query,
    datasource: panel.binding.catalog ?? panel.datasource,
    binding: { ...panel.binding, query, kind },
  };
}

function PanelForm({
  panel,
  error,
  testRows,
  saving,
  updatePanel,
  testQuery,
  save,
  onClose,
}: {
  panel: DashboardPanel;
  error: string | null;
  testRows: number | null;
  saving: boolean;
  updatePanel: (patch: Partial<DashboardPanel>) => void;
  testQuery: () => void;
  save: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3 text-xs">
        <div className="space-y-1">
          <Label htmlFor="panel-title">Title</Label>
          <Input
            id="panel-title"
            value={panel.title}
            onChange={(e) => updatePanel({ title: e.target.value })}
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="panel-sql">SQL</Label>
          <Textarea
            id="panel-sql"
            value={panel.query}
            onChange={(e) => {
              const query = e.target.value;
              updatePanel(
                panel.binding ? { query, binding: { ...panel.binding, query } } : { query },
              );
            }}
            rows={8}
            spellCheck={false}
            className="font-mono text-xs"
          />
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => void testQuery()}>
              Test query
            </Button>
            {testRows != null && <span className="text-muted-foreground">{testRows} rows</span>}
          </div>
        </div>
        {error && <p className="whitespace-pre-wrap text-destructive">{error}</p>}
      </div>
      <div className="flex gap-2 border-t border-border/80 p-3">
        <Button type="button" size="sm" onClick={() => void save()} disabled={saving}>
          {saving && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}Save
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </>
  );
}

function usePanelEditorState(projectId: string, workspaceId: string, panelId: string) {
  const [spec, setSpec] = useState<DashboardSpec | null>(null);
  const [panel, setPanel] = useState<DashboardPanel | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testRows, setTestRows] = useState<number | null>(null);
  useEffect(() => {
    setLoading(true);
    void getDesignDashboard(projectId, workspaceId, "main", { cache: "no-store" })
      .then((dash) => {
        setSpec(dash);
        const p = dash.panels?.find((x) => x.id === panelId) ?? null;
        setPanel(p);
        setError(p ? null : `Panel "${panelId}" not found in data/dashboards/main.json`);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, [projectId, workspaceId, panelId]);
  const updatePanel = useCallback((patch: Partial<DashboardPanel>) => {
    setPanel((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);
  async function testQuery() {
    if (!panel) return;
    const sql = (panel.binding?.query ?? panel.query)?.trim();
    if (!sql) return;
    setError(null);
    try {
      const r = await queryDesignData(projectId, workspaceId, sql);
      setTestRows(r.rowCount);
    } catch (err) {
      setTestRows(null);
      setError(err instanceof Error ? err.message : "Query failed");
    }
  }
  async function save() {
    if (!spec || !panel) return;
    setSaving(true);
    setError(null);
    try {
      const savedPanel = normalizePanelForSave(panel);
      const next: DashboardSpec = {
        ...spec,
        panels: spec.panels.map((p) => (p.id === panelId ? savedPanel : p)),
      };
      await putDesignDashboard(projectId, workspaceId, "main", next);
      setSpec(next);
      setPanel(savedPanel);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }
  return {
    spec,
    setSpec,
    panel,
    setPanel,
    loading,
    saving,
    setSaving,
    error,
    setError,
    testRows,
    setTestRows,
    updatePanel,
    testQuery,
    save,
  };
}

export function DesignPanelEditor({
  projectId,
  workspaceId,
  panelId,
  onClose,
  onSaved,
}: DesignPanelEditorProps) {
  const state = usePanelEditorState(projectId, workspaceId, panelId);
  const { panel, loading, saving, error, testRows, updatePanel, testQuery, save: rawSave } = state;
  const save = useCallback(async () => {
    await rawSave();
    onSaved?.();
  }, [rawSave, onSaved]);

  if (loading)
    return (
      <div className="flex h-full items-center justify-center p-6">
        <IconLoader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  if (!panel)
    return (
      <div className="p-4 text-sm text-destructive">
        {error ?? "Panel not found"}
        <Button variant="ghost" size="sm" className="mt-2" onClick={onClose}>
          Close
        </Button>
      </div>
    );

  return (
    <div className="flex h-full flex-col border-l border-border/80 bg-card">
      <div className="flex items-center justify-between border-b border-border/80 px-3 py-2">
        <span className="text-xs font-medium">Panel: {panelId}</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 hover:bg-muted"
          aria-label="Close"
        >
          <IconX className="h-4 w-4" />
        </button>
      </div>
      <PanelForm
        panel={panel}
        error={error}
        testRows={testRows}
        saving={saving}
        updatePanel={updatePanel}
        testQuery={testQuery}
        save={save}
        onClose={onClose}
      />
    </div>
  );
}
