"use client";

import Link from "@/components/routing/app-link";
import { Badge } from "@kandev/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@kandev/ui/card";
import type { DesignProject } from "@/lib/design/design-api";
import { cn } from "@/lib/utils";

type DesignProjectCardProps = {
  project: DesignProject;
  workspaceId: string;
};

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "running") return "default";
  if (status === "error") return "destructive";
  return "secondary";
}

export function DesignProjectCard({ project, workspaceId }: DesignProjectCardProps) {
  const href = `/design/projects/${encodeURIComponent(project.id)}?workspaceId=${encodeURIComponent(workspaceId)}`;

  return (
    <Link href={href} className="block cursor-pointer">
      <Card className={cn("transition-colors hover:bg-accent/30")}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="truncate text-base">{project.name}</CardTitle>
            <Badge variant={statusVariant(project.status)}>{project.status}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {project.template ? (
              <Badge variant="outline" className="text-[10px] font-normal">
                {project.template}
              </Badge>
            ) : null}
            {project.kind ? (
              <Badge variant="outline" className="text-[10px] font-normal">
                {project.kind}
              </Badge>
            ) : null}
          </div>
          {project.status_message ? (
            <CardDescription className="line-clamp-2 text-xs text-destructive">
              {project.status_message}
            </CardDescription>
          ) : null}
          {project.project_path ? (
            <CardDescription className="truncate font-mono text-[11px]">
              {project.project_path}
            </CardDescription>
          ) : null}
        </CardHeader>
      </Card>
    </Link>
  );
}
