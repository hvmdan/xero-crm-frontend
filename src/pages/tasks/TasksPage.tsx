import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Search, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SelectField } from '@/components/common/FormField';
import { DataTable, type Column } from '@/components/common/DataTable';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { TaskFormDialog } from './TaskFormDialog';
import {
  tasksApi,
  TASK_STATUSES,
  TASK_PRIORITIES,
  type Task,
  type TaskListQuery,
} from '@/lib/api/work';
import { optionsApi } from '@/lib/api/options';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { cn, formatDate } from '@/lib/utils';

export function TasksPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('tasks:write');
  const canDelete = hasPermission('tasks:delete');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [relatedType, setRelatedType] = useState<'customer' | 'lead' | 'deal' | ''>('');
  const [relatedId, setRelatedId] = useState('');
  const [overdue, setOverdue] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [editing, setEditing] = useState<Task | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query: TaskListQuery = {
    page,
    limit,
    sortBy,
    sortOrder,
    search: debouncedSearch || undefined,
    status: (status || undefined) as TaskListQuery['status'],
    priority: (priority || undefined) as TaskListQuery['priority'],
    assigneeId: assigneeId || undefined,
    customerId: relatedType === 'customer' ? relatedId || undefined : undefined,
    leadId: relatedType === 'lead' ? relatedId || undefined : undefined,
    dealId: relatedType === 'deal' ? relatedId || undefined : undefined,
    overdue: overdue === 'true' ? true : undefined,
  };
  const key = JSON.stringify(query);

  const list = useQuery({ queryKey: ['tasks', key], queryFn: () => tasksApi.list(query) });
  const users = useQuery({
    queryKey: ['users', 'options'],
    queryFn: () => optionsApi.users(),
    enabled: hasPermission('users:read'),
  });
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => optionsApi.customers(),
    enabled: hasPermission('customers:read'),
  });
  const contacts = useQuery({
    queryKey: ['contacts', 'options'],
    queryFn: () => optionsApi.contacts(),
    enabled: formOpen && hasPermission('contacts:read'),
  });
  const leads = useQuery({
    queryKey: ['leads', 'options'],
    queryFn: () => optionsApi.leads(),
    enabled: hasPermission('leads:read'),
  });
  const deals = useQuery({
    queryKey: ['deals', 'options'],
    queryFn: () => optionsApi.deals(),
    enabled: hasPermission('deals:read'),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const setStatusAsync = async (task: Task, value: 'PENDING' | 'IN_PROGRESS') => {
    setBusy(true);
    try {
      await tasksApi.update(task.id, { status: value });
      toast.success(value === 'PENDING' ? 'Task reopened.' : 'Task marked in progress.');
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async (task: Task) => {
    setBusy(true);
    try {
      await tasksApi.complete(task.id);
      toast.success('Task completed.');
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await tasksApi.remove(deleting.id);
      toast.success('Task deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Task>[] = [
    {
      key: 'title',
      header: 'Task',
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className={cn('truncate font-medium', row.status === 'COMPLETED' && 'text-muted-foreground line-through')}>
            {row.title}
          </p>
          <p className="truncate text-xs text-muted-foreground">{row.description || '—'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.status === 'COMPLETED' ? 'success' : row.status === 'CANCELLED' ? 'destructive' : 'secondary'}>
          {formatSource(row.status)}
        </Badge>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      render: (row) => (
        <Badge
          variant={row.priority === 'URGENT' ? 'destructive' : row.priority === 'HIGH' ? 'warning' : 'outline'}
        >
          {row.priority.toLowerCase()}
        </Badge>
      ),
    },
    {
      key: 'dueAt',
      header: 'Due',
      sortable: true,
      render: (row) => {
        if (!row.dueAt) return <span className="text-muted-foreground">—</span>;
        const overdueTask = new Date(row.dueAt) < new Date() && !['COMPLETED', 'CANCELLED'].includes(row.status);
        return (
          <span className={cn('whitespace-nowrap text-xs', overdueTask ? 'font-medium text-destructive' : 'text-muted-foreground')}>
            {formatDate(row.dueAt)}
            {overdueTask && ' · overdue'}
          </span>
        );
      },
    },
    {
      key: 'assignee',
      header: 'Assignee',
      render: (row) =>
        row.assignee ? `${row.assignee.firstName} ${row.assignee.lastName}` : <span className="text-muted-foreground">—</span>,
    },
    {
      key: 'related',
      header: 'Related to',
      render: (row) =>
        row.customer
          ? row.customer.companyName || `${row.customer.firstName}`
          : row.lead
            ? `${row.lead.firstName} ${row.lead.lastName ?? ''}`
            : row.deal
              ? row.deal.name
              : '—',
    },
    ...(canWrite || canDelete
      ? [
          {
            key: 'actions',
            header: '',
            render: (row: Task) => (
              <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                {canWrite && row.status === 'PENDING' && (
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => void handleComplete(row)}>
                    <Check className="h-3.5 w-3.5" /> Complete
                  </Button>
                )}
                {canWrite && row.status !== 'PENDING' && row.status !== 'CANCELLED' && (
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => void setStatusAsync(row, 'PENDING')}>
                    <RotateCcw className="h-3.5 w-3.5" /> Reopen
                  </Button>
                )}
                {canWrite && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(row);
                      setFormOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                )}
                {canDelete && (
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(row)}>
                    Delete
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Tasks</h2>
          <p className="mt-1 text-sm text-muted-foreground">Follow-ups, reminders and work across your CRM.</p>
        </div>
        {canWrite && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New task
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search task titles…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <SelectField
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={TASK_STATUSES.map((item) => ({ value: item, label: formatSource(item) }))}
            placeholder="All statuses"
          />
          <SelectField
            value={priority}
            onChange={(value) => {
              setPriority(value);
              setPage(1);
            }}
            options={TASK_PRIORITIES.map((item) => ({ value: item, label: formatSource(item) }))}
            placeholder="All priorities"
          />
          <SelectField
            value={assigneeId}
            onChange={(value) => {
              setAssigneeId(value);
              setPage(1);
            }}
            options={(users.data?.data ?? []).map((user) => ({
              value: user.id,
              label: `${user.firstName} ${user.lastName}`,
            }))}
            placeholder="All assignees"
          />
          <SelectField
            value={overdue}
            onChange={(value) => {
              setOverdue(value);
              setPage(1);
            }}
            options={[
              { value: 'true', label: 'Overdue only' },
              { value: 'false', label: 'Not overdue' },
            ]}
            placeholder="Any due state"
          />
          <div className="grid grid-cols-2 gap-2 lg:col-span-2">
            <SelectField
              value={relatedType}
              onChange={(value) => {
                setRelatedType(value as 'customer' | 'lead' | 'deal' | '');
                setRelatedId('');
                setPage(1);
              }}
              options={[
                { value: 'customer', label: 'Customer' },
                { value: 'lead', label: 'Lead' },
                { value: 'deal', label: 'Deal' },
              ]}
              placeholder="Any relation"
            />
            <SelectField
              value={relatedId}
              onChange={(value) => {
                setRelatedId(value);
                setPage(1);
              }}
              options={
                relatedType === 'customer'
                  ? (customers.data?.data ?? []).map((item) => ({
                      value: item.id,
                      label: item.companyName || `${item.firstName} ${item.lastName ?? ''}`,
                    }))
                  : relatedType === 'lead'
                    ? (leads.data?.data ?? []).map((item) => ({
                        value: item.id,
                        label: `${item.firstName} ${item.lastName ?? ''}${item.company ? ` · ${item.company}` : ''}`,
                      }))
                    : (deals.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))
              }
              placeholder={relatedType ? `Select ${relatedType}` : 'Choose relation first'}
            />
          </div>
        </div>

        {list.isError ? (
          <div className="p-6 text-center text-sm text-destructive">
            {toMessage(list.error)}
            <Button variant="outline" size="sm" className="ml-3" onClick={() => void list.refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={list.data?.data ?? []}
            rowKey={(row) => row.id}
            loading={list.isPending}
            emptyMessage="No tasks match your filters. Create a task to get started."
            page={page}
            limit={limit}
            total={list.data?.meta?.total ?? 0}
            onPageChange={setPage}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key) => {
              if (sortBy === key) setSortOrder((current) => (current === 'asc' ? 'desc' : 'asc'));
              else {
                setSortBy(key);
                setSortOrder('asc');
              }
            }}
            onRowClick={(row) => navigate(`/tasks/${row.id}`)}
          />
        )}
      </Card>

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        task={editing}
        users={(users.data?.data ?? []).map((user) => ({
          value: user.id,
          label: `${user.firstName} ${user.lastName}`,
        }))}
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
          label: `${item.firstName} ${item.lastName ?? ''}${item.company ? ` · ${item.company}` : ''}`,
        }))}
        deals={(deals.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete task?"
        description={`${deleting?.title} and its reminders will be permanently removed. This cannot be undone.`}
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
