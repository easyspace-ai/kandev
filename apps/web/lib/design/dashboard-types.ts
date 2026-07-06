export type DashboardPanel = {
  id: string;
  title: string;
  query: string;
  datasource?: string;
  binding?: {
    kind?: "catalog" | "inline-sql" | "transform" | "model";
    catalog?: string;
    query?: string;
    transformPath?: string;
    model?: string;
  };
  refresh?: { interval?: string };
  viz?: { type?: string };
  layout?: { x?: number; y?: number; w?: number; h?: number };
};

export type DashboardSpec = {
  title?: string;
  panels: DashboardPanel[];
};
