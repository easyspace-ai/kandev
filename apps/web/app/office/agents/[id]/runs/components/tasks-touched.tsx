"use client";

import Link from "@/components/routing/app-link";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@kandev/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@kandev/ui/table";
import { getTask } from "@/lib/api/domains/office-extended-api";
import type { OfficeTask } from "@/lib/state/slices/office/types";
import { StatusIcon } from "@/app/office/tasks/status-icon";

type TasksTouchedProps = {
  runId: string;
  /**
   * Pre-resolved task ids from the run detail response. The component
   * fetches the full task rows (identifier, title, status, priority)
   * via the existing tasks API. Empty list renders the empty state.
   */
  taskIds: string[];
};

/**
 * Tasks Touched table on the run detail page. Each row links to
 * `/office/tasks/:id`. Renders a compact empty state when the run
 * produced no activity rows under any task — common for e.g. heartbeat
 * runs that finished without claiming any task work.
 *
 * Prop contract is stable (Wave 0): `runId` + `taskIds`. The real task
 * rows are fetched lazily after render so the run detail page can
 * stream in even before the tasks API responds.
 */
export function TasksTouched({ runId, taskIds }: TasksTouchedProps) {
  const { t } = useTranslation();
  if (taskIds.length === 0) {
    return <EmptyState t={t} />;
  }
  return (
    <Card data-testid="tasks-touched" data-run-id={runId}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t("office.agentRuns.panels.tasksTouched")}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <TasksTable taskIds={taskIds} t={t} />
      </CardContent>
    </Card>
  );
}

function EmptyState({ t }: { t: (key: string) => string }) {
  return (
    <Card data-testid="tasks-touched-empty">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t("office.agentRuns.panels.tasksTouched")}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <p className="text-xs text-muted-foreground">
          {t("office.agentRuns.panels.noTasksModified")}
        </p>
      </CardContent>
    </Card>
  );
}

type RowState =
  | { kind: "loading"; id: string }
  | { kind: "loaded"; task: OfficeTask }
  | { kind: "error"; id: string };

function TasksTable({ taskIds, t }: { taskIds: string[]; t: (key: string) => string }) {
  const rows = useTaskRows(taskIds);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[110px]">{t("office.agentRuns.panels.identifier")}</TableHead>
          <TableHead>{t("office.agentRuns.panels.title")}</TableHead>
          <TableHead className="w-[120px]">{t("office.agentRuns.panels.status")}</TableHead>
          <TableHead className="w-[100px]">{t("office.agentRuns.panels.priority")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TaskTableRow key={rowKey(row)} row={row} />
        ))}
      </TableBody>
    </Table>
  );
}

function rowKey(row: RowState): string {
  if (row.kind === "loaded") return row.task.id;
  return row.id;
}

function TaskTableRow({
  row,
  t,
}: {
  row: RowState;
  t: (key: string, opts?: Record<string, string>) => string;
}) {
  if (row.kind === "loading") {
    return (
      <TableRow data-testid="tasks-touched-row-loading">
        <TableCell colSpan={4} className="text-xs text-muted-foreground">
          {t("office.agentRuns.panels.loading", { id: shortId(row.id) })}
        </TableCell>
      </TableRow>
    );
  }
  if (row.kind === "error") {
    return (
      <TableRow data-testid="tasks-touched-row-error">
        <TableCell colSpan={4} className="text-xs text-muted-foreground">
          {t("office.agentRuns.panels.failedToLoad", { id: shortId(row.id) })}
        </TableCell>
      </TableRow>
    );
  }
  const { task } = row;
  return (
    <TableRow
      data-testid="tasks-touched-row"
      data-task-id={task.id}
      className="cursor-pointer hover:bg-muted/60"
    >
      <TableCell className="font-mono text-xs">
        <Link href={`/office/tasks/${task.id}`} className="hover:underline">
          {task.identifier || shortId(task.id)}
        </Link>
      </TableCell>
      <TableCell>
        <Link
          href={`/office/tasks/${task.id}`}
          className="hover:underline"
          data-testid="tasks-touched-row-title"
        >
          {task.title || t("office.agentRuns.panels.untitled")}
        </Link>
      </TableCell>
      <TableCell>
        <span className="inline-flex items-center gap-1.5 text-xs">
          <StatusIcon status={task.status} className="h-3.5 w-3.5" />
          {formatStatus(task.status)}
        </span>
      </TableCell>
      <TableCell className="text-xs capitalize">{task.priority || "—"}</TableCell>
    </TableRow>
  );
}

function shortId(id: string): string {
  return id.length > 8 ? id.slice(0, 8) : id;
}

function formatStatus(status: string): string {
  return status.replace(/_/g, " ");
}

/**
 * Loads each task row in parallel via the per-task API. Kept inline in
 * this file because it's only used here; the office store is task-tree
 * shaped and not optimal for an arbitrary id list.
 */
function useTaskRows(taskIds: string[]): RowState[] {
  const [results, setResults] = useState<Record<string, RowState>>({});
  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      taskIds.map(async (id) => {
        try {
          const res = await getTask(id);
          return [id, { kind: "loaded" as const, task: res.task }] as const;
        } catch {
          return [id, { kind: "error" as const, id }] as const;
        }
      }),
    ).then((entries) => {
      if (!cancelled) setResults(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [taskIds]);
  return useMemo(
    () => taskIds.map((id) => results[id] ?? { kind: "loading" as const, id }),
    [taskIds, results],
  );
}
