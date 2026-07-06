import { fetchJson, type ApiRequestOptions } from "@/lib/api/client";

export type DesignDataColumn = {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  default?: string;
};

export type DesignDataIndex = {
  name: string;
  columns: string[];
  unique: boolean;
};

export type DesignDataTableSchema = {
  name: string;
  columns: DesignDataColumn[];
  indexes: DesignDataIndex[];
  rowCount: number;
  policies?: string[];
  rlsEnabled?: boolean;
};

export type DesignDataSchema = {
  tables: DesignDataTableSchema[];
};

export type DesignDataQueryResult = {
  rows: Record<string, unknown>[];
  rowCount: number;
  fields: string[];
  truncated: boolean;
};

export type DesignDataMigration = {
  migration_id: string;
  sql_hash: string;
};

function dataPath(projectId: string, workspaceId: string, suffix: string) {
  return `/api/v1/design/projects/${encodeURIComponent(projectId)}/data/${suffix}?workspaceId=${encodeURIComponent(workspaceId)}`;
}

export function fetchDesignDataSchema(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<DesignDataSchema>(dataPath(projectId, workspaceId, "schema"), options);
}

export function queryDesignData(
  projectId: string,
  workspaceId: string,
  sql: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<DesignDataQueryResult>(dataPath(projectId, workspaceId, "query"), {
    ...options,
    init: {
      method: "POST",
      body: JSON.stringify({ sql }),
      ...options?.init,
    },
  });
}

export function fetchDesignDataMigrations(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<{ migrations: DesignDataMigration[] }>(
    dataPath(projectId, workspaceId, "migrations"),
    options,
  );
}

export type DesignJobDefinition = {
  id: string;
  description?: string;
  steps?: { type: string; config?: Record<string, unknown> }[];
};

export type DesignRoutineDefinition = {
  id: string;
  cron?: string;
  job_id?: string;
  enable?: boolean;
};

export type DesignJobRunResult = {
  success: boolean;
  job_id: string;
  message?: string;
};

function projectPath(projectId: string, workspaceId: string, suffix: string) {
  return `/api/v1/design/projects/${encodeURIComponent(projectId)}/${suffix}?workspaceId=${encodeURIComponent(workspaceId)}`;
}

export function fetchDesignJobs(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<{ jobs: DesignJobDefinition[] }>(
    projectPath(projectId, workspaceId, "jobs"),
    options,
  );
}

export function fetchDesignRoutines(
  projectId: string,
  workspaceId: string,
  options?: ApiRequestOptions,
) {
  return fetchJson<{ routines: DesignRoutineDefinition[] }>(
    projectPath(projectId, workspaceId, "routines"),
    options,
  );
}

export function runDesignJob(
  projectId: string,
  workspaceId: string,
  jobId: string,
  options?: ApiRequestOptions,
) {
  const path = `/api/v1/design/projects/${encodeURIComponent(projectId)}/jobs/${encodeURIComponent(jobId)}/run?workspaceId=${encodeURIComponent(workspaceId)}`;
  return fetchJson<DesignJobRunResult>(path, {
    ...options,
    init: {
      method: "POST",
      ...options?.init,
    },
  });
}

/** Relative path to a job YAML file under the project root. */
export function designJobYamlPath(jobId: string): string {
  return `data/jobs/${jobId}.yaml`;
}

/** Build a safe read query for browsing table rows. */
export function designTableBrowseSql(tableName: string, limit = 100): string {
  const escaped = tableName.replace(/"/g, '""');
  return `SELECT * FROM "${escaped}" LIMIT ${limit}`;
}
