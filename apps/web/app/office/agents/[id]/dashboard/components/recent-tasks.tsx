import Link from "@/components/routing/app-link";
import { useTranslation } from "react-i18next";
import { Badge } from "@kandev/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@kandev/ui/card";
import type { AgentRecentTask } from "@/lib/api/domains/office-extended-api";
import { formatShortDate } from "./format-date";

type Props = { tasks: AgentRecentTask[] };

const STATUS_KEYS: Record<string, string> = {
  todo: "office.agentDashboard.recentTasks.todo",
  in_progress: "office.agentDashboard.recentTasks.inProgress",
  in_review: "office.agentDashboard.recentTasks.inReview",
  done: "office.agentDashboard.recentTasks.done",
  blocked: "office.agentDashboard.recentTasks.blocked",
  cancelled: "office.agentDashboard.recentTasks.cancelled",
  backlog: "office.agentDashboard.recentTasks.backlog",
};

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  done: "default",
  in_progress: "secondary",
  in_review: "secondary",
  blocked: "destructive",
  cancelled: "outline",
  backlog: "outline",
  todo: "outline",
};

export function RecentTasks({ tasks }: Props) {
  const { t } = useTranslation();
  return (
    <Card data-testid="recent-tasks-card">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{t("office.agentDashboard.recentTasks.title")}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("office.agentDashboard.recentTasks.noTasks")}
          </p>
        ) : (
          <ul className="space-y-1">
            {tasks.map((task) => (
              <li
                key={task.task_id}
                data-testid="recent-task-row"
                data-task-id={task.task_id}
                className="flex items-center justify-between gap-2 px-2 py-1 rounded-md hover:bg-muted/50"
              >
                <Link
                  href={`/office/tasks/${task.task_id}`}
                  className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer"
                >
                  {task.identifier ? (
                    <span className="text-xs font-mono text-muted-foreground shrink-0">
                      {task.identifier}
                    </span>
                  ) : null}
                  <span className="text-sm truncate">{task.title}</span>
                </Link>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    variant={STATUS_VARIANT[task.status] ?? "outline"}
                    className="text-[10px] py-0"
                  >
                    {t(STATUS_KEYS[task.status] ?? task.status)}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">
                    {formatShortDate(task.last_active_at)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
