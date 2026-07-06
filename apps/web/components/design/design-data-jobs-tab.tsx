"use client";

import { memo, useCallback, useEffect, useState } from "react";
import {
  IconExternalLink,
  IconFolder,
  IconLoader2,
  IconPlayerPlay,
  IconRefresh,
} from "@tabler/icons-react";
import { Badge } from "@kandev/ui/badge";
import { Button } from "@kandev/ui/button";
import { ScrollArea } from "@kandev/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@kandev/ui/table";
import { PanelBody } from "@/components/task/panel-primitives";
import { useDesignProjectAdapter } from "@/hooks/domains/design/use-design-project-adapter";
import {
  designJobYamlPath,
  fetchDesignJobs,
  fetchDesignRoutines,
  runDesignJob,
  type DesignJobDefinition,
  type DesignRoutineDefinition,
} from "@/lib/design/data-client";
import { useTranslation } from "react-i18next";

type JobRunStatus = {
  state: "idle" | "running" | "success" | "error";
  message?: string;
  at?: string;
};

function useDesignJobsState(projectId: string, workspaceId: string) {
  const [jobs, setJobs] = useState<DesignJobDefinition[]>([]);
  const [routines, setRoutines] = useState<DesignRoutineDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runStatusById, setRunStatusById] = useState<Record<string, JobRunStatus>>({});
  const [runningJobId, setRunningJobId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!projectId || !workspaceId) return;
    setLoading(true);
    setError(null);
    try {
      const [jobsResponse, routinesResponse] = await Promise.all([
        fetchDesignJobs(projectId, workspaceId, { cache: "no-store" }),
        fetchDesignRoutines(projectId, workspaceId, { cache: "no-store" }),
      ]);
      setJobs(jobsResponse.jobs ?? []);
      setRoutines(routinesResponse.routines ?? []);
    } catch (err) {
      setJobs([]);
      setRoutines([]);
      setError(err instanceof Error ? err.message : "Failed to load jobs");
    } finally {
      setLoading(false);
    }
  }, [projectId, workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const runJob = useCallback(
    async (jobId: string) => {
      if (!projectId || !workspaceId) return;
      setRunningJobId(jobId);
      setRunStatusById((current) => ({
        ...current,
        [jobId]: { state: "running" },
      }));
      try {
        const result = await runDesignJob(projectId, workspaceId, jobId, { cache: "no-store" });
        setRunStatusById((current) => ({
          ...current,
          [jobId]: {
            state: "success",
            message: result.message ?? "Completed",
            at: new Date().toISOString(),
          },
        }));
      } catch (err) {
        setRunStatusById((current) => ({
          ...current,
          [jobId]: {
            state: "error",
            message: err instanceof Error ? err.message : "Run failed",
            at: new Date().toISOString(),
          },
        }));
      } finally {
        setRunningJobId(null);
      }
    },
    [projectId, workspaceId],
  );

  return {
    jobs,
    routines,
    loading,
    error,
    load,
    runJob,
    runningJobId,
    runStatusById,
  };
}

function formatRunStatus(status: JobRunStatus | undefined, t: (key: string) => string): string {
  if (!status || status.state === "idle") return t("design.data.jobs.lastRunNever");
  if (status.state === "running") return t("design.data.jobs.lastRunRunning");
  if (status.state === "success") return status.message ?? t("common.status.success");
  return status.message ?? t("common.status.error");
}

function JobsTable({
  jobs,
  runningJobId,
  runStatusById,
  onRun,
  onOpenYaml,
}: {
  jobs: DesignJobDefinition[];
  runningJobId: string | null;
  runStatusById: Record<string, JobRunStatus>;
  onRun: (jobId: string) => void;
  onOpenYaml: (jobId: string) => void;
}) {
  const { t } = useTranslation();

  if (jobs.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-xs text-muted-foreground">
        <IconFolder className="h-6 w-6" />
        <p className="text-center">{t("design.data.jobs.empty")}</p>
        <p className="text-center font-mono text-[10px]">data/jobs/*.yaml</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">{t("design.data.jobs.columnJob")}</TableHead>
            <TableHead className="text-xs">{t("design.data.jobs.columnLastRun")}</TableHead>
            <TableHead className="text-xs text-right">
              {t("design.data.jobs.columnActions")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job) => {
            const isRunning = runningJobId === job.id;
            const status = runStatusById[job.id];
            return (
              <TableRow key={job.id}>
                <TableCell className="align-top">
                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      className="cursor-pointer text-left text-xs font-medium hover:underline"
                      onClick={() => onOpenYaml(job.id)}
                      title={designJobYamlPath(job.id)}
                    >
                      {job.id}
                    </button>
                    {job.description ? (
                      <span className="text-[10px] text-muted-foreground">{job.description}</span>
                    ) : null}
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {designJobYamlPath(job.id)}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="align-top text-xs text-muted-foreground">
                  {formatRunStatus(status, t)}
                </TableCell>
                <TableCell className="align-top text-right">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 cursor-pointer px-2 text-xs"
                    disabled={isRunning}
                    onClick={() => void onRun(job.id)}
                  >
                    {isRunning ? (
                      <IconLoader2 className="mr-1 h-3 w-3 animate-spin" />
                    ) : (
                      <IconPlayerPlay className="mr-1 h-3 w-3" />
                    )}
                    {t("design.data.jobs.run")}
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </ScrollArea>
  );
}

function RoutinesTable({ routines }: { routines: DesignRoutineDefinition[] }) {
  const { t } = useTranslation();

  if (routines.length === 0) {
    return (
      <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
        {t("design.data.routines.empty")}
      </p>
    );
  }

  return (
    <div className="border-t border-border">
      <div className="px-3 py-2 text-xs font-medium text-muted-foreground">
        {t("design.data.routines.title")}
      </div>
      <ScrollArea className="max-h-[180px]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">{t("design.data.routines.columnRoutine")}</TableHead>
              <TableHead className="text-xs">{t("design.data.routines.columnCron")}</TableHead>
              <TableHead className="text-xs">{t("design.data.routines.columnJob")}</TableHead>
              <TableHead className="text-xs">{t("design.data.routines.columnEnabled")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {routines.map((routine) => (
              <TableRow key={routine.id}>
                <TableCell className="text-xs font-medium">{routine.id}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {routine.cron || "—"}
                </TableCell>
                <TableCell className="text-xs">{routine.job_id || "—"}</TableCell>
                <TableCell>
                  <Badge variant={routine.enable ? "default" : "outline"} className="text-[10px]">
                    {routine.enable ? t("common.status.enabled") : t("common.status.disabled")}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
    </div>
  );
}

/** Jobs and scheduled routines from data/jobs and data/routines. */
export const DesignDataJobsTab = memo(function DesignDataJobsTab() {
  const { t } = useTranslation();
  const { projectId, workspaceId, openFileByPath } = useDesignProjectAdapter();
  const state = useDesignJobsState(projectId, workspaceId);

  const openJobYaml = useCallback(
    (jobId: string) => {
      void openFileByPath(designJobYamlPath(jobId));
    },
    [openFileByPath],
  );

  if (state.loading) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
        <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
        {t("design.data.jobs.loading")}
      </div>
    );
  }

  if (state.error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-xs text-destructive">
        {state.error}
        <Button
          size="sm"
          variant="outline"
          className="cursor-pointer"
          onClick={() => void state.load()}
        >
          {t("common.actions.retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{t("design.data.jobs.hint")}</p>
          <p className="truncate font-mono text-[10px] text-muted-foreground">data/jobs/</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            className="h-7 cursor-pointer px-2 text-xs"
            disabled={state.jobs.length === 0}
            onClick={() => {
              const first = state.jobs[0];
              if (first) void openFileByPath(designJobYamlPath(first.id));
            }}
            title={t("design.data.jobs.openFolder")}
          >
            <IconExternalLink className="mr-1 h-3 w-3" />
            {t("design.data.jobs.openFolder")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 cursor-pointer p-0"
            title={t("common.actions.refresh")}
            onClick={() => void state.load()}
          >
            <IconRefresh className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      <PanelBody padding={false} scroll={false} className="min-h-0 flex-1">
        <JobsTable
          jobs={state.jobs}
          runningJobId={state.runningJobId}
          runStatusById={state.runStatusById}
          onRun={state.runJob}
          onOpenYaml={openJobYaml}
        />
      </PanelBody>
      <RoutinesTable routines={state.routines} />
      <p className="shrink-0 border-t border-border px-3 py-2 text-[10px] text-muted-foreground">
        {t("design.data.jobs.webhookStub")}
      </p>
    </div>
  );
});
