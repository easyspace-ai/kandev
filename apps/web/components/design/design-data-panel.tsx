"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { IconDatabase, IconLoader2, IconPlayerPlay, IconRefresh } from "@tabler/icons-react";
import { Badge } from "@kandev/ui/badge";
import { Button } from "@kandev/ui/button";
import { Label } from "@kandev/ui/label";
import { ScrollArea } from "@kandev/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@kandev/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@kandev/ui/tabs";
import { PanelBody, PanelHeaderBar, PanelRoot } from "@/components/task/panel-primitives";
import { DesignDataJobsTab } from "@/components/design/design-data-jobs-tab";
import { useDesignProjectAdapter } from "@/hooks/domains/design/use-design-project-adapter";
import {
  designTableBrowseSql,
  fetchDesignDataMigrations,
  fetchDesignDataSchema,
  queryDesignData,
  type DesignDataMigration,
  type DesignDataQueryResult,
  type DesignDataSchema,
  type DesignDataTableSchema,
} from "@/lib/design/data-client";
import { cn } from "@/lib/utils";

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function DataResultsTable({ result }: { result: DesignDataQueryResult | null }) {
  if (!result) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
        Run a query or select a table to view rows.
      </div>
    );
  }

  if (result.fields.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
        Query returned no columns.
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <Table>
        <TableHeader>
          <TableRow>
            {result.fields.map((field) => (
              <TableHead key={field} className="whitespace-nowrap text-xs">
                {field}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={result.fields.length}
                className="text-center text-xs text-muted-foreground"
              >
                No rows.
              </TableCell>
            </TableRow>
          ) : (
            result.rows.map((row, index) => (
              <TableRow key={index}>
                {result.fields.map((field) => (
                  <TableCell key={field} className="max-w-[240px] truncate text-xs font-mono">
                    {formatCellValue(row[field])}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
        {result.rowCount} row{result.rowCount === 1 ? "" : "s"}
        {result.truncated ? " (truncated)" : ""}
      </div>
    </ScrollArea>
  );
}

function SchemaTableList({
  tables,
  selectedTable,
  onSelect,
}: {
  tables: DesignDataTableSchema[];
  selectedTable: string | null;
  onSelect: (name: string) => void;
}) {
  if (tables.length === 0) {
    return <p className="p-3 text-xs text-muted-foreground">No user tables in project database.</p>;
  }

  return (
    <div className="pb-2">
      {tables.map((table) => (
        <button
          key={table.name}
          type="button"
          className={cn(
            "flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-xs hover:bg-muted/60",
            selectedTable === table.name && "bg-muted",
          )}
          onClick={() => onSelect(table.name)}
        >
          <span className="truncate font-medium">{table.name}</span>
          <Badge variant="outline" className="shrink-0 text-[10px] font-normal">
            {table.rowCount}
          </Badge>
        </button>
      ))}
    </div>
  );
}

function MigrationsTable({ migrations }: { migrations: DesignDataMigration[] }) {
  if (migrations.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
        No applied migrations.
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">Migration</TableHead>
            <TableHead className="text-xs">SQL hash</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {migrations.map((migration) => (
            <TableRow key={migration.migration_id}>
              <TableCell className="text-xs font-medium">{migration.migration_id}</TableCell>
              <TableCell className="truncate font-mono text-xs text-muted-foreground">
                {migration.sql_hash}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ScrollArea>
  );
}

function useDesignDataState(projectId: string, workspaceId: string) {
  const [schema, setSchema] = useState<DesignDataSchema | null>(null);
  const [schemaLoading, setSchemaLoading] = useState(true);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [querySql, setQuerySql] = useState("SELECT 1");
  const [queryResult, setQueryResult] = useState<DesignDataQueryResult | null>(null);
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [migrations, setMigrations] = useState<DesignDataMigration[]>([]);
  const [migrationsLoading, setMigrationsLoading] = useState(false);
  const [migrationsError, setMigrationsError] = useState<string | null>(null);

  const loadSchema = useCallback(async () => {
    if (!projectId || !workspaceId) return;
    setSchemaLoading(true);
    setSchemaError(null);
    try {
      const next = await fetchDesignDataSchema(projectId, workspaceId, { cache: "no-store" });
      setSchema(next);
    } catch (err) {
      setSchema(null);
      setSchemaError(err instanceof Error ? err.message : "Failed to load schema");
    } finally {
      setSchemaLoading(false);
    }
  }, [projectId, workspaceId]);

  const runQuery = useCallback(
    async (sql: string) => {
      if (!projectId || !workspaceId) return;
      setQueryLoading(true);
      setQueryError(null);
      try {
        const result = await queryDesignData(projectId, workspaceId, sql, { cache: "no-store" });
        setQueryResult(result);
        setQuerySql(sql);
      } catch (err) {
        setQueryError(err instanceof Error ? err.message : "Query failed");
      } finally {
        setQueryLoading(false);
      }
    },
    [projectId, workspaceId],
  );

  const loadMigrations = useCallback(async () => {
    if (!projectId || !workspaceId) return;
    setMigrationsLoading(true);
    setMigrationsError(null);
    try {
      const response = await fetchDesignDataMigrations(projectId, workspaceId, {
        cache: "no-store",
      });
      setMigrations(response.migrations ?? []);
    } catch (err) {
      setMigrations([]);
      setMigrationsError(err instanceof Error ? err.message : "Failed to load migrations");
    } finally {
      setMigrationsLoading(false);
    }
  }, [projectId, workspaceId]);

  useEffect(() => {
    void loadSchema();
  }, [loadSchema]);

  const browseTable = useCallback(
    (tableName: string) => {
      setSelectedTable(tableName);
      void runQuery(designTableBrowseSql(tableName));
    },
    [runQuery],
  );

  const tables = useMemo(() => schema?.tables ?? [], [schema]);

  return {
    schemaLoading,
    schemaError,
    tables,
    selectedTable,
    browseTable,
    loadSchema,
    querySql,
    setQuerySql,
    queryResult,
    queryLoading,
    queryError,
    runQuery,
    migrations,
    migrationsLoading,
    migrationsError,
    loadMigrations,
  };
}

function DesignDataBrowseTab({
  tables,
  selectedTable,
  onSelectTable,
  queryResult,
}: {
  tables: DesignDataTableSchema[];
  selectedTable: string | null;
  onSelectTable: (name: string) => void;
  queryResult: DesignDataQueryResult | null;
}) {
  return (
    <div className="grid h-full min-h-0 grid-cols-[180px_minmax(0,1fr)]">
      <PanelRoot className="h-full min-h-0 border-r border-border">
        <PanelHeaderBar className="border-b border-border px-2">
          <span className="text-xs text-muted-foreground">Tables</span>
        </PanelHeaderBar>
        <PanelBody padding={false} className="min-h-0">
          <ScrollArea className="h-full">
            <SchemaTableList
              tables={tables}
              selectedTable={selectedTable}
              onSelect={onSelectTable}
            />
          </ScrollArea>
        </PanelBody>
      </PanelRoot>
      <PanelBody padding={false} scroll={false} className="min-h-0">
        <DataResultsTable result={queryResult} />
      </PanelBody>
    </div>
  );
}

function DesignDataMigrationsTab({
  migrationsLoading,
  migrationsError,
  migrations,
  onRetry,
}: {
  migrationsLoading: boolean;
  migrationsError: string | null;
  migrations: DesignDataMigration[];
  onRetry: () => void;
}) {
  if (migrationsLoading) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
        <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
        Loading migrations…
      </div>
    );
  }

  if (migrationsError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-xs text-destructive">
        {migrationsError}
        <Button size="sm" variant="outline" className="cursor-pointer" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }

  return <MigrationsTable migrations={migrations} />;
}

function DesignDataQueryTab({
  querySql,
  onQuerySqlChange,
  onRun,
  queryLoading,
  queryError,
  queryResult,
}: {
  querySql: string;
  onQuerySqlChange: (value: string) => void;
  onRun: () => void;
  queryLoading: boolean;
  queryError: string | null;
  queryResult: DesignDataQueryResult | null;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <form
        className="flex shrink-0 flex-col gap-2 border-b border-border p-3"
        onSubmit={(event) => {
          event.preventDefault();
          onRun();
        }}
      >
        <Label htmlFor="design-data-sql" className="text-xs text-muted-foreground">
          SQL (SELECT only)
        </Label>
        <textarea
          id="design-data-sql"
          value={querySql}
          onChange={(event) => onQuerySqlChange(event.target.value)}
          className="min-h-[88px] w-full resize-y rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
          spellCheck={false}
        />
        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" className="cursor-pointer" disabled={queryLoading}>
            {queryLoading ? (
              <IconLoader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <IconPlayerPlay className="mr-1.5 h-3.5 w-3.5" />
            )}
            Run query
          </Button>
          {queryError ? <span className="text-xs text-destructive">{queryError}</span> : null}
        </div>
      </form>
      <PanelBody padding={false} scroll={false} className="min-h-0 flex-1">
        <DataResultsTable result={queryResult} />
      </PanelBody>
    </div>
  );
}

/** Design workspace data panel — schema browse, SQL query, migrations. */
export const DesignDataPanel = memo(function DesignDataPanel() {
  const { t } = useTranslation();
  const { projectId, workspaceId } = useDesignProjectAdapter();
  const state = useDesignDataState(projectId, workspaceId);

  if (state.schemaLoading || state.schemaError) {
    return (
      <PanelRoot className="h-full min-h-0" data-testid="design-data-panel">
        <PanelBody className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
          {state.schemaLoading ? (
            <>
              <IconLoader2 className="h-4 w-4 animate-spin" /> Loading database schema…
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 p-4 text-sm">
              <IconDatabase className="h-8 w-8 text-muted-foreground" />
              <p className="text-center text-muted-foreground">{state.schemaError}</p>
              <Button
                size="sm"
                variant="outline"
                className="cursor-pointer"
                onClick={() => void state.loadSchema()}
              >
                <IconRefresh className="mr-1.5 h-3.5 w-3.5" /> Retry
              </Button>
            </div>
          )}
        </PanelBody>
      </PanelRoot>
    );
  }

  return (
    <PanelRoot className="h-full min-h-0" data-testid="design-data-panel">
      <Tabs
        defaultValue="browse"
        className="flex h-full min-h-0 flex-col"
        onValueChange={(value) => {
          if (value === "migrations") void state.loadMigrations();
        }}
      >
        <PanelHeaderBar className="border-b border-border px-2">
          <TabsList className="h-8 bg-transparent p-0">
            <TabsTrigger value="browse" className="h-7 cursor-pointer px-2 text-xs">
              Browse
            </TabsTrigger>
            <TabsTrigger value="query" className="h-7 cursor-pointer px-2 text-xs">
              SQL
            </TabsTrigger>
            <TabsTrigger value="migrations" className="h-7 cursor-pointer px-2 text-xs">
              Migrations
            </TabsTrigger>
            <TabsTrigger value="jobs" className="h-7 cursor-pointer px-2 text-xs">
              {t("design.data.jobs.tab")}
            </TabsTrigger>
          </TabsList>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 w-7 cursor-pointer p-0"
            title="Refresh schema"
            onClick={() => void state.loadSchema()}
          >
            <IconRefresh className="h-3.5 w-3.5" />
          </Button>
        </PanelHeaderBar>
        <TabsContent value="browse" className="mt-0 min-h-0 flex-1">
          <DesignDataBrowseTab
            tables={state.tables}
            selectedTable={state.selectedTable}
            onSelectTable={state.browseTable}
            queryResult={state.queryResult}
          />
        </TabsContent>
        <TabsContent value="query" className="mt-0 min-h-0 flex-1">
          <DesignDataQueryTab
            querySql={state.querySql}
            onQuerySqlChange={state.setQuerySql}
            onRun={() => void state.runQuery(state.querySql)}
            queryLoading={state.queryLoading}
            queryError={state.queryError}
            queryResult={state.queryResult}
          />
        </TabsContent>
        <TabsContent value="migrations" className="mt-0 min-h-0 flex-1">
          <PanelBody padding={false} scroll={false} className="h-full min-h-0">
            <DesignDataMigrationsTab
              migrationsLoading={state.migrationsLoading}
              migrationsError={state.migrationsError}
              migrations={state.migrations}
              onRetry={() => void state.loadMigrations()}
            />
          </PanelBody>
        </TabsContent>
        <TabsContent value="jobs" className="mt-0 min-h-0 flex-1">
          <DesignDataJobsTab />
        </TabsContent>
      </Tabs>
    </PanelRoot>
  );
});
