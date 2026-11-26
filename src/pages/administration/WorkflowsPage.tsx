import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Pencil, Play, Plus, RefreshCw, Trash2, Workflow as WorkflowIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { SelectField } from '@/components/common/FormField';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  WORKFLOW_STATUSES,
  WORKFLOW_TRIGGERS,
  workflowsApi,
  type WorkflowPayload,
  type WorkflowRecord,
  type WorkflowStatus,
  type WorkflowTrigger,
} from '@/lib/api/administration';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { formatDate } from '@/lib/utils';

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required.'),
  description: z.string().trim().optional(),
  trigger: z.enum(WORKFLOW_TRIGGERS),
  status: z.enum(WORKFLOW_STATUSES),
  triggerConfig: z.string().optional(),
  actions: z.string().min(2, 'Provide at least one action as JSON.'),
});
type FormValues = z.infer<typeof schema>;

export function WorkflowsPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('workflows:write');
  const canDelete = hasPermission('workflows:delete');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [tab, setTab] = useState<'workflows' | 'executions'>('workflows');
  const [editing, setEditing] = useState<WorkflowRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<WorkflowRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useQuery({
    queryKey: ['workflows', search, status],
    queryFn: () => workflowsApi.list({ search: search || undefined, status: (status || undefined) as WorkflowStatus | undefined, limit: 100 }),
  });
  const executions = useQuery({
    queryKey: ['workflows', 'executions'],
    queryFn: () => workflowsApi.executions({ limit: 30 }),
    enabled: tab === 'executions' && hasPermission('workflows:read'),
    refetchInterval: 10000,
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['workflows'] });
  };

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', trigger: 'MANUAL', status: 'DRAFT', triggerConfig: '{}', actions: '[]' },
  });

  const openForm = (record?: WorkflowRecord) => {
    setEditing(record ?? null);
    reset(record ? {
      name: record.name,
      description: record.description ?? '',
      trigger: record.trigger,
      status: record.status,
      triggerConfig: JSON.stringify(record.triggerConfig ?? {}, null, 2),
      actions: JSON.stringify(record.actions ?? [], null, 2),
    } : { name: '', trigger: 'MANUAL', status: 'DRAFT', triggerConfig: '{}', actions: '[]' });
    setFormOpen(true);
  };

  const submit = async (values: FormValues) => {
    let triggerConfig: Record<string, unknown>;
    let actions: WorkflowPayload['actions'];
    try {
      triggerConfig = JSON.parse(values.triggerConfig || '{}');
      actions = JSON.parse(values.actions) as WorkflowPayload['actions'];
      if (!Array.isArray(actions) || actions.length === 0) throw new Error('actions must be a non-empty array');
    } catch {
      toast.error('triggerConfig and actions must be valid JSON (actions: non-empty array).');
      return;
    }
    setBusy(true);
    try {
      const payload: WorkflowPayload = {
        name: values.name,
        description: values.description || undefined,
        trigger: values.trigger,
        status: values.status,
        triggerConfig,
        actions,
      };
      if (editing) await workflowsApi.update(editing.id, payload);
      else await workflowsApi.create(payload);
      toast.success(editing ? 'Workflow updated.' : 'Workflow created.');
      setFormOpen(false);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const trigger = async (record: WorkflowRecord) => {
    setBusy(true);
    try {
      await workflowsApi.trigger(record.id, 'Workflow', record.id);
      toast.success('Execution queued.');
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const retry = async (id: string) => {
    setBusy(true);
    try {
      await workflowsApi.retry(id);
      toast.success('Execution re-queued.');
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await workflowsApi.remove(deleting.id);
      toast.success('Workflow deleted.');
      setDeleting(null);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-2xl font-semibold tracking-tight">Workflows</h2><p className="mt-1 text-sm text-muted-foreground">Automation rules and their execution history.</p></div>
        {canWrite && <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> New workflow</Button>}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border">
        {(['workflows', 'executions'] as const).map((item) => (
          <button key={item} type="button" onClick={() => setTab(item)} className={`border-b-2 px-3 py-2 text-sm font-medium capitalize ${tab === item ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>{item}</button>
        ))}
      </div>

      {tab === 'workflows' ? (
        <Card>
          <div className="flex flex-wrap gap-3 border-b border-border p-4">
            <Input className="max-w-xs" placeholder="Search workflows…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="w-44">
              <SelectField value={status} onChange={setStatus} options={WORKFLOW_STATUSES.map((item) => ({ value: item, label: formatSource(item) }))} placeholder="All statuses" />
            </div>
          </div>
          <div className="p-4">
            {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
              : list.isPending ? <div className="space-y-2">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
              : (list.data?.data ?? []).length === 0 ? <EmptyState message="No workflows configured yet." />
              : (
                <div className="space-y-2">
                  {list.data?.data.map((wf) => (
                    <div key={wf.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 p-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><WorkflowIcon className="h-4 w-4" /></div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{wf.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{formatSource(wf.trigger)} · {wf.actions.length} action(s) · updated {formatDate(wf.updatedAt)}</p>
                      </div>
                      <Badge variant={wf.status === 'ACTIVE' ? 'success' : 'secondary'}>{wf.status.toLowerCase()}</Badge>
                      {canWrite && (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" disabled={busy} onClick={() => void trigger(wf)}><Play className="h-4 w-4" /> Run</Button>
                          <Button variant="ghost" size="sm" onClick={() => openForm(wf)}><Pencil className="h-4 w-4" /></Button>
                          {canDelete && <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(wf)}><Trash2 className="h-4 w-4" /></Button>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
          </div>
        </Card>
      ) : (
        <Card>
          <div className="flex items-center gap-2 border-b border-border p-4"><Button variant="ghost" size="sm" onClick={() => void executions.refetch()}><RefreshCw className="h-4 w-4" /> Refresh</Button></div>
          <div className="p-4">
            {executions.isError ? <ErrorState message={toMessage(executions.error)} onRetry={() => void executions.refetch()} />
              : executions.data?.data.length ? (
                <ul className="space-y-2">
                  {executions.data.data.map((ex) => (
                    <li key={ex.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 p-3 text-sm">
                      <Activity className="h-4 w-4 text-muted-foreground" />
                      <div className="min-w-0 flex-1"><p className="truncate font-medium">{ex.triggerEntityType || 'Workflow'} · {ex.id.slice(0, 8)}</p><p className="text-xs text-muted-foreground">{formatDate(ex.startedAt)}</p></div>
                      <Badge variant={ex.status === 'SUCCESS' ? 'success' : ex.status === 'FAILED' ? 'destructive' : 'secondary'}>{ex.status.toLowerCase()}</Badge>
                      {ex.error && <span className="truncate text-xs text-destructive">{ex.error}</span>}
                      {canWrite && ex.status === 'FAILED' && <Button variant="ghost" size="sm" disabled={busy} onClick={() => void retry(ex.id)}>Retry</Button>}
                    </li>
                  ))}
                </ul>
              ) : <EmptyState message="No workflow executions recorded." />}
          </div>
        </Card>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Edit workflow' : 'New workflow'}</DialogTitle><DialogDescription>Actions and triggers are stored as JSON and validated by the backend.</DialogDescription></DialogHeader>
          <form onSubmit={handleSubmit(submit)} className="grid gap-4">
            <div><p className="mb-1.5 text-sm font-medium">Name</p><Input {...register('name')} />{errors.name && <p className="mt-1 text-xs text-destructive">{errors.name.message}</p>}</div>
            <div><p className="mb-1.5 text-sm font-medium">Description</p><Textarea rows={2} {...register('description')} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><p className="mb-1.5 text-sm font-medium">Trigger</p><SelectField value={watch('trigger')} onChange={(v) => setValue('trigger', v as WorkflowTrigger)} options={WORKFLOW_TRIGGERS.map((t) => ({ value: t, label: formatSource(t) }))} placeholder="Select" /></div>
              <div><p className="mb-1.5 text-sm font-medium">Status</p><SelectField value={watch('status')} onChange={(v) => setValue('status', v as WorkflowStatus)} options={WORKFLOW_STATUSES.map((s) => ({ value: s, label: formatSource(s) }))} placeholder="Select" /></div>
            </div>
            <div><p className="mb-1.5 text-sm font-medium">Trigger config (JSON)</p><Textarea rows={4} className="font-mono text-xs" {...register('triggerConfig')} /></div>
            <div><p className="mb-1.5 text-sm font-medium">Actions (JSON array)</p><Textarea rows={5} className="font-mono text-xs" {...register('actions')} />{errors.actions && <p className="mt-1 text-xs text-destructive">{errors.actions.message}</p>}</div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{editing ? 'Save changes' : 'Create workflow'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Delete workflow?" description="The workflow and its executions will be removed." busy={busy} onConfirm={() => void handleDelete()} />
    </div>
  );
}
