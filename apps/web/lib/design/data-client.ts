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

/** Build a safe read query for browsing table rows. */
export function designTableBrowseSql(tableName: string, limit = 100): string {
  const escaped = tableName.replace(/"/g, '""');
  return `SELECT * FROM "${escaped}" LIMIT ${limit}`;
}
