import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListTodo,
  Pencil,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { SelectField } from '@/components/common/FormField';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { TaskFormDialog } from '@/pages/tasks/TaskFormDialog';
import { ActivityFormDialog } from '@/pages/activities/ActivityFormDialog';
import { tasksApi, activitiesApi, TASK_STATUSES, type Activity, type Task } from '@/lib/api/work';
import { optionsApi } from '@/lib/api/options';
import {
  addDays,
  addMonths,
  dateKey,
  daysForView,
  formatTime,
  rangeForView,
  sameDay,
  titleForView,
  type CalendarView,
} from '@/lib/calendar';
import { formatSource } from '@/lib/dashboard';
import { cn } from '@/lib/utils';

interface CalendarEvent {
  id: string;
  kind: 'task' | 'activity';
  title: string;
  start: Date;
  raw: Task | Activity;
}

export function CalendarPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWriteTasks = hasPermission('tasks:write');
  const canWriteActivities = hasPermission('activities:write');

  const [date, setDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>('month');
  const [eventType, setEventType] = useState<'all' | 'task' | 'activity'>('all');
  const [taskStatus, setTaskStatus] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const [taskForm, setTaskForm] = useState(false);
  const [activityForm, setActivityForm] = useState(false);

  const { start, end } = useMemo(() => rangeForView(date, view), [date, view]);
  const rangeKey = `${start.toISOString()}-${end.toISOString()}`;

  const tasks = useQuery({
    queryKey: ['calendar', 'tasks', rangeKey, assigneeId, taskStatus],
    queryFn: () =>
      tasksApi.list({
        limit: 100,
        dueBefore: end.toISOString(),
        assigneeId: assigneeId || undefined,
        status: (taskStatus || undefined) as 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED',
      }),
    enabled: eventType !== 'activity' && hasPermission('tasks:read'),
  });
  const activities = useQuery({
    queryKey: ['calendar', 'activities', rangeKey],
    queryFn: () =>
      activitiesApi.list({ limit: 100, from: start.toISOString(), to: end.toISOString() }),
    enabled: eventType !== 'task' && hasPermission('activities:read'),
  });

  const users = useQuery({
    queryKey: ['users', 'options'],
    queryFn: () => optionsApi.users(),
    enabled: hasPermission('users:read'),
  });
  const optionQueries = {
    customers: useQuery({ queryKey: ['customers', 'options'], queryFn: () => optionsApi.customers(), enabled: (taskForm || activityForm) && hasPermission('customers:read') }),
    contacts: useQuery({ queryKey: ['contacts', 'options'], queryFn: () => optionsApi.contacts(), enabled: activityForm && hasPermission('contacts:read') }),
    leads: useQuery({ queryKey: ['leads', 'options'], queryFn: () => optionsApi.leads(), enabled: (taskForm || activityForm) && hasPermission('leads:read') }),
    deals: useQuery({ queryKey: ['deals', 'options'], queryFn: () => optionsApi.deals(), enabled: (taskForm || activityForm) && hasPermission('deals:read') }),
  };

  const events = useMemo<CalendarEvent[]>(() => {
    const result: CalendarEvent[] = [];
    for (const task of tasks.data?.data ?? []) {
      if (!task.dueAt) continue;
      const startAt = new Date(task.dueAt);
      if (startAt < start || startAt > end) continue;
      result.push({ id: `task-${task.id}`, kind: 'task', title: task.title, start: startAt, raw: task });
    }
    for (const activity of activities.data?.data ?? []) {
      const startAt = new Date(activity.occurredAt);
      if (startAt < start || startAt > end) continue;
      result.push({
        id: `activity-${activity.id}`,
        kind: 'activity',
        title: activity.subject || formatSource(activity.type),
        start: startAt,
        raw: activity,
      });
    }
    return result.sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [tasks.data, activities.data, start, end]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const key = dateKey(event.start);
      map.set(key, [...(map.get(key) ?? []), event]);
    }
    return map;
  }, [events]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['calendar'] });
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['activities'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const navigateDate = (direction: -1 | 1) => {
    if (view === 'month') setDate((current) => addMonths(current, direction));
    else if (view === 'week') setDate((current) => addDays(current, direction * 7));
    else setDate((current) => addDays(current, direction));
  };

  const dayColumns = useMemo(() => daysForView(date, view), [date, view]);
  const isLoading = (eventType !== 'activity' && tasks.isPending) || (eventType !== 'task' && activities.isPending);
  const hasError = (eventType !== 'activity' && tasks.isError) || (eventType !== 'task' && activities.isError);

  const renderEvent = (event: CalendarEvent, compact = false) => (
    <button
      key={event.id}
      type="button"
      onClick={() => setSelected(event)}
      className={cn(
        'w-full rounded-md border px-2 py-1.5 text-left text-xs transition-colors hover:shadow-sm',
        event.kind === 'task'
          ? 'border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100'
          : 'border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-900 dark:bg-violet-950/50 dark:text-violet-100',
      )}
    >
      <span className="flex items-center gap-1.5">
        {event.kind === 'task' ? <ListTodo className="h-3 w-3 shrink-0" /> : <CalendarDays className="h-3 w-3 shrink-0" />}
        <span className="truncate font-medium">{event.title}</span>
      </span>
      {!compact && <span className="mt-0.5 block pl-4 text-[11px] opacity-70">{formatTime(event.start)}</span>}
    </button>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Calendar</h2>
          <p className="mt-1 text-sm text-muted-foreground">Tasks and activities from your workspace records.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWriteTasks && (
            <Button onClick={() => setTaskForm(true)}>
              <Plus className="h-4 w-4" /> Task
            </Button>
          )}
          {canWriteActivities && (
            <Button variant="outline" onClick={() => setActivityForm(true)}>
              <Plus className="h-4 w-4" /> Activity
            </Button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => navigateDate(-1)} aria-label="Previous period">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDate(new Date())}>
              Today
            </Button>
            <Button variant="outline" size="icon" onClick={() => navigateDate(1)} aria-label="Next period">
              <ChevronRight className="h-4 w-4" />
            </Button>
            <span className="ml-2 text-sm font-semibold">{titleForView(date, view)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-border bg-card p-1">
              {(['month', 'week', 'day'] as CalendarView[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setView(item)}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                    view === item ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
            <SelectField
              value={eventType}
              onChange={(value) => setEventType(value as 'all' | 'task' | 'activity')}
              options={[
                { value: 'all', label: 'All events' },
                { value: 'task', label: 'Tasks only' },
                { value: 'activity', label: 'Activities only' },
              ]}
              placeholder="Event type"
            />
            <SelectField
              value={taskStatus}
              onChange={setTaskStatus}
              options={TASK_STATUSES.map((status) => ({ value: status, label: formatSource(status) }))}
              placeholder="Any task status"
            />
            <SelectField
              value={assigneeId}
              onChange={setAssigneeId}
              options={(users.data?.data ?? []).map((user) => ({
                value: user.id,
                label: `${user.firstName} ${user.lastName}`,
              }))}
              placeholder="Any assignee"
            />
          </div>
        </div>

        <div className="p-4">
          {hasError ? (
            <ErrorState
              message={tasks.error ? 'Tasks could not be loaded.' : 'Activities could not be loaded.'}
              onRetry={() => {
                void tasks.refetch();
                void activities.refetch();
              }}
            />
          ) : isLoading ? (
            <div className="grid gap-2 sm:grid-cols-7">
              {Array.from({ length: 7 }, (_, index) => (
                <Skeleton key={index} className="h-48 rounded-lg" />
              ))}
            </div>
          ) : view === 'month' ? (
            <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-border">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
                <div key={label} className="border-b border-border bg-muted/50 px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {label}
                </div>
              ))}
              {dayColumns.map((day) => {
                const dayEvents = eventsByDay.get(dateKey(day)) ?? [];
                return (
                  <div
                    key={dateKey(day)}
                    className={cn(
                      'min-h-[110px] border-b border-r border-border p-1.5',
                      day.getMonth() !== date.getMonth() && 'bg-muted/20 opacity-60',
                      sameDay(day, new Date()) && 'bg-primary/5',
                    )}
                  >
                    <p className={cn('mb-1 text-right text-xs tabular-nums', sameDay(day, new Date()) ? 'font-bold text-primary' : 'text-muted-foreground')}>
                      {day.getDate()}
                    </p>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((event) => renderEvent(event, true))}
                      {dayEvents.length > 3 && (
                        <p className="pl-1 text-[11px] text-muted-foreground">+{dayEvents.length - 3} more</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : view === 'week' ? (
            <div className="grid gap-2 md:grid-cols-7">
              {dayColumns.map((day) => {
                const dayEvents = eventsByDay.get(dateKey(day)) ?? [];
                return (
                  <div key={dateKey(day)} className="min-h-[260px] rounded-lg border border-border p-2">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase text-muted-foreground">
                        {new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(day)}
                      </span>
                      <span className={cn('text-sm font-semibold tabular-nums', sameDay(day, new Date()) && 'text-primary')}>
                        {day.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dayEvents.length === 0 ? (
                        <p className="py-6 text-center text-[11px] text-muted-foreground">No events</p>
                      ) : (
                        dayEvents.map((event) => renderEvent(event))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl">
              {events.length === 0 ? (
                <EmptyState message="No tasks or activities on this day." />
              ) : (
                <ol className="space-y-3">
                  {events.map((event) => (
                    <li key={event.id} className="flex gap-4 rounded-lg border border-border p-3">
                      <span className="w-14 shrink-0 text-sm font-medium tabular-nums text-muted-foreground">
                        {formatTime(event.start)}
                      </span>
                      <div className="min-w-0 flex-1">{renderEvent(event)}</div>
                      <Badge variant="outline" className="shrink-0 capitalize">{event.kind}</Badge>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
            <DialogDescription>
              {selected ? `${selected.kind === 'task' ? 'Task' : 'Activity'} · ${selected.start.toLocaleString()}` : ''}
            </DialogDescription>
          </DialogHeader>
          {selected && selected.kind === 'task' ? (
            <div className="space-y-2 text-sm">
              <p><span className="text-muted-foreground">Status:</span> {formatSource((selected.raw as Task).status)}</p>
              <p><span className="text-muted-foreground">Priority:</span> {formatSource((selected.raw as Task).priority)}</p>
              {(selected.raw as Task).description && <p className="whitespace-pre-wrap">{(selected.raw as Task).description}</p>}
            </div>
          ) : selected ? (
            <div className="space-y-2 text-sm">
              <p><span className="text-muted-foreground">Type:</span> {formatSource((selected.raw as Activity).type)}</p>
              {(selected.raw as Activity).body && <p className="whitespace-pre-wrap">{(selected.raw as Activity).body}</p>}
            </div>
          ) : null}
          <DialogFooter>
            {selected?.kind === 'task' && (
              <Button variant="outline" onClick={() => navigate(`/tasks/${(selected.raw as Task).id}`)}>
                Open task
              </Button>
            )}
            {selected?.kind === 'activity' && (
              <Button variant="outline" onClick={() => navigate('/activities')}>
                Open activities
              </Button>
            )}
            {selected?.kind === 'task' && canWriteTasks && (
              <Button
                onClick={() => {
                  setTaskForm(true);
                  setSelected(null);
                }}
              >
                <Pencil className="h-4 w-4" /> Edit task
              </Button>
            )}
            <Button variant="ghost" onClick={() => setSelected(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TaskFormDialog
        open={taskForm}
        onOpenChange={setTaskForm}
        users={(users.data?.data ?? []).map((user) => ({ value: user.id, label: `${user.firstName} ${user.lastName}` }))}
        customers={(optionQueries.customers.data?.data ?? []).map((item) => ({
          value: item.id,
          label: item.companyName || `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        contacts={(optionQueries.contacts.data?.data ?? []).map((item) => ({
          value: item.id,
          label: `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        leads={(optionQueries.leads.data?.data ?? []).map((item) => ({
          value: item.id,
          label: `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        deals={(optionQueries.deals.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        onSaved={refresh}
      />
      <ActivityFormDialog
        open={activityForm}
        onOpenChange={setActivityForm}
        customers={(optionQueries.customers.data?.data ?? []).map((item) => ({
          value: item.id,
          label: item.companyName || `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        contacts={(optionQueries.contacts.data?.data ?? []).map((item) => ({
          value: item.id,
          label: `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        leads={(optionQueries.leads.data?.data ?? []).map((item) => ({
          value: item.id,
          label: `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        deals={(optionQueries.deals.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        onSaved={refresh}
      />
    </div>
  );
}
