import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, CalendarClock, Circle, ListChecks } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { EmptyState, Panel, PanelSkeleton } from './Panel';
import { formatDate } from '@/lib/utils';

interface Props {
  pending: number;
  overdue: number;
  upcoming: Array<{ id: string; title: string; dueAt?: string | null; priority: string }>;
  loading: boolean;
}

export function TasksOverview({ pending, overdue, upcoming, loading }: Props) {
  const future = upcoming.filter((task) => task.dueAt && new Date(task.dueAt) >= new Date()).slice(0, 5);

  return (
    <Panel
      title="Tasks overview"
      description="Your follow-ups at a glance"
      action={
        <Link to="/tasks" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
          View tasks <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      }
    >
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-muted/50 p-3 text-center">
          <ListChecks className="mx-auto h-4 w-4 text-primary" />
          <p className="mt-2 text-xl font-semibold tabular-nums">{loading ? '—' : pending}</p>
          <p className="text-[11px] text-muted-foreground">Pending</p>
        </div>
        <div className="rounded-lg bg-muted/50 p-3 text-center">
          <AlertTriangle className="mx-auto h-4 w-4 text-amber-500" />
          <p className="mt-2 text-xl font-semibold tabular-nums">{loading ? '—' : overdue}</p>
          <p className="text-[11px] text-muted-foreground">Overdue</p>
        </div>
        <div className="rounded-lg bg-muted/50 p-3 text-center">
          <CalendarClock className="mx-auto h-4 w-4 text-emerald-500" />
          <p className="mt-2 text-xl font-semibold tabular-nums">{loading ? '—' : future.length}</p>
          <p className="text-[11px] text-muted-foreground">Upcoming</p>
        </div>
      </div>

      <div className="mt-5">
        {loading ? (
          <PanelSkeleton rows={3} />
        ) : future.length === 0 ? (
          <EmptyState compact message="No upcoming tasks in the next 7 days." />
        ) : (
          <ul className="space-y-3">
            {future.map((task) => (
              <li key={task.id} className="flex items-start gap-3">
                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{task.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Due {task.dueAt ? formatDate(task.dueAt) : '—'}
                  </p>
                </div>
                <Badge
                  variant={
                    task.priority === 'URGENT' ? 'destructive' : task.priority === 'HIGH' ? 'warning' : 'secondary'
                  }
                  className="shrink-0"
                >
                  {task.priority.toLowerCase()}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
