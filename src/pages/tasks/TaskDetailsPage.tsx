import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bell, CheckCircle2, Clock, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { FormField, SelectField } from '@/components/common/FormField';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { TaskFormDialog } from './TaskFormDialog';
import { tasksApi, REMINDER_CHANNELS, type ReminderChannel, type Task } from '@/lib/api/work';
import { optionsApi } from '@/lib/api/options';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { formatDate } from '@/lib/utils';

export function TaskDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [editing, setEditing] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderAt, setReminderAt] = useState('');
  const [reminderChannel, setReminderChannel] = useState<ReminderChannel>('IN_APP');
  const [deletingReminder, setDeletingReminder] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const task = useQuery({ queryKey: ['tasks', id], queryFn: () => tasksApi.get(id), enabled: Boolean(id) });
  const users = useQuery({
    queryKey: ['users', 'options'],
    queryFn: () => optionsApi.users(),
    enabled: editing && hasPermission('users:read'),
  });
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => optionsApi.customers(),
    enabled: editing && hasPermission('customers:read'),
  });
  const contacts = useQuery({
    queryKey: ['contacts', 'options'],
    queryFn: () => optionsApi.contacts(),
    enabled: editing && hasPermission('contacts:read'),
  });
  const leads = useQuery({
    queryKey: ['leads', 'options'],
    queryFn: () => optionsApi.leads(),
    enabled: editing && hasPermission('leads:read'),
  });
  const deals = useQuery({
    queryKey: ['deals', 'options'],
    queryFn: () => optionsApi.deals(),
    enabled: editing && hasPermission('deals:read'),
  });

  const record = task.data?.data;
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['tasks', id] });
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleAddReminder = async () => {
    if (!record || !reminderAt) return;
    setBusy(true);
    try {
      await tasksApi.addReminder(record.id, new Date(reminderAt).toISOString(), reminderChannel);
      toast.success('Reminder scheduled.');
      setReminderOpen(false);
      setReminderAt('');
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveReminder = async () => {
    if (!record || !deletingReminder) return;
    setBusy(true);
    try {
      await tasksApi.removeReminder(record.id, deletingReminder);
      toast.success('Reminder removed.');
      setDeletingReminder(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!record) return;
    setBusy(true);
    try {
      await tasksApi.remove(record.id);
      toast.success('Task deleted.');
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      navigate('/tasks', { replace: true });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (task.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full rounded-lg" />
      </div>
    );
  }
  if (task.isError || !record) {
    return (
      <ErrorState
        message={task.error ? toMessage(task.error) : 'Task not found.'}
        onRetry={() => void task.refetch()}
      />
    );
  }

  const overdue = record.dueAt && new Date(record.dueAt) < new Date() && !['COMPLETED', 'CANCELLED'].includes(record.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/tasks')} aria-label="Back to tasks">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">{record.title}</h2>
              <Badge variant={record.status === 'COMPLETED' ? 'success' : 'secondary'}>
                {formatSource(record.status)}
              </Badge>
              <Badge variant={record.priority === 'URGENT' ? 'destructive' : 'outline'}>
                {record.priority.toLowerCase()}
              </Badge>
              {overdue && <Badge variant="destructive">Overdue</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">Created {formatDate(record.createdAt)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission('tasks:write') && (
            <>
              {record.status !== 'COMPLETED' && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={async () => {
                    try {
                      await tasksApi.complete(record.id);
                      toast.success('Task completed.');
                      refresh();
                    } catch (error) {
                      toast.error(toMessage(error));
                    }
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" /> Complete
                </Button>
              )}
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
              <Button onClick={() => setReminderOpen(true)}>
                <Bell className="h-4 w-4" /> Add reminder
              </Button>
            </>
          )}
          {hasPermission('tasks:delete') && (
            <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Task details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="whitespace-pre-wrap text-sm">{record.description || 'No description provided.'}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Detail label="Due" value={record.dueAt ? formatDate(record.dueAt) : '—'} icon={Clock} />
              <Detail
                label="Assignee"
                value={record.assignee ? `${record.assignee.firstName} ${record.assignee.lastName}` : 'Unassigned'}
              />
              <Detail
                label="Customer"
                value={record.customer ? record.customer.companyName || record.customer.firstName || '—' : '—'}
              />
              <Detail label="Lead" value={record.lead ? `${record.lead.firstName} ${record.lead.lastName ?? ''}` : '—'} />
              <Detail label="Deal" value={record.deal?.name ?? '—'} />
              <Detail label="Completed" value={record.completedAt ? formatDate(record.completedAt) : '—'} />
            </div>
            <div className="flex gap-2">
              {record.customer?.id && (
                <Button variant="link" className="h-auto p-0" onClick={() => navigate(`/customers/${record.customer?.id}`)}>
                  View customer →
                </Button>
              )}
              {record.lead?.id && (
                <Button variant="link" className="h-auto p-0" onClick={() => navigate(`/leads/${record.lead?.id}`)}>
                  View lead →
                </Button>
              )}
              {record.deal?.id && (
                <Button variant="link" className="h-auto p-0" onClick={() => navigate(`/deals/${record.deal?.id}`)}>
                  View deal →
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Bell className="h-4 w-4" /> Reminders
            </CardTitle>
          </CardHeader>
          <CardContent className="min-h-[140px]">
            {record.reminders?.length ? (
              <ul className="space-y-3">
                {record.reminders.map((reminder) => (
                  <li key={reminder.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{formatDate(reminder.remindAt)}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatSource(reminder.channel)} · {formatSource(reminder.status)}
                      </p>
                      {reminder.error && <p className="text-xs text-destructive">{reminder.error}</p>}
                    </div>
                    {hasPermission('tasks:write') && reminder.status === 'PENDING' && (
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busy}
                        onClick={() => setDeletingReminder(reminder.id)}
                        aria-label="Remove reminder"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="No reminders scheduled. Reminders are delivered by the backend worker." />
            )}
          </CardContent>
        </Card>
      </div>

      <TaskFormDialog
        open={editing}
        onOpenChange={setEditing}
        task={record as Task}
        users={(users.data?.data ?? []).map((user) => ({ value: user.id, label: `${user.firstName} ${user.lastName}` }))}
        customers={(customers.data?.data ?? []).map((item) => ({
          value: item.id,
          label: item.companyName || `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        contacts={(contacts.data?.data ?? []).map((item) => ({
          value: item.id,
          label: `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        leads={(leads.data?.data ?? []).map((item) => ({
          value: item.id,
          label: `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        deals={(deals.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        onSaved={refresh}
      />

      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule reminder</DialogTitle>
            <DialogDescription>The backend queues a BullMQ job and records its delivery status.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FormField label="Remind at">
              <Input
                type="datetime-local"
                value={reminderAt}
                onChange={(event) => setReminderAt(event.target.value)}
              />
            </FormField>
            <FormField label="Channel">
              <SelectField
                value={reminderChannel}
                onChange={(value) => setReminderChannel(value as ReminderChannel)}
                options={REMINDER_CHANNELS.map((channel) => ({ value: channel, label: formatSource(channel) }))}
                placeholder="Select channel"
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReminderOpen(false)}>Cancel</Button>
            <Button disabled={!reminderAt || busy} onClick={() => void handleAddReminder()}>
              Schedule reminder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingReminder)}
        onOpenChange={(open) => !open && setDeletingReminder(null)}
        title="Remove reminder?"
        description="The queued job will be cancelled where possible and the reminder deleted."
        confirmLabel="Remove"
        busy={busy}
        onConfirm={() => void handleRemoveReminder()}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete task?"
        description={`${record.title} and its reminders will be permanently removed.`}
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

function Detail({ label, value, icon: Icon }: { label: string; value: string; icon?: typeof Clock }) {
  return (
    <div className="flex items-start gap-2">
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-sm">{value}</p>
      </div>
    </div>
  );
}
