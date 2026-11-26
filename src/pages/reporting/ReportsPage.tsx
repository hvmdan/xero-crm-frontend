import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileBarChart, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { FormField, SelectField } from '@/components/common/FormField';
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
  REPORT_FORMATS,
  REPORT_TYPES,
  reportsApi,
  type Report,
  type ReportType,
  type ReportFormat,
} from '@/lib/api/reporting';
import { downloadFile, toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { formatDate } from '@/lib/utils';

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(150),
  type: z.enum(REPORT_TYPES),
  format: z.enum(REPORT_FORMATS),
  from: z.string().optional(),
  to: z.string().optional(),
  ownerId: z.string().optional(),
  teamId: z.string().optional(),
  status: z.string().trim().optional(),
  entity: z.enum(['deal', 'lead', 'customer', 'task']).optional(),
});
type FormValues = z.infer<typeof schema>;

export function ReportsPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('reports:write');
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const [editing, setEditing] = useState<Report | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['reports', page, type],
    queryFn: () => reportsApi.list({ page, limit: 15, type: (type || undefined) as ReportType | undefined, sortOrder: 'desc' }),
    refetchInterval: (query) => {
      const items = query.state.data?.data ?? [];
      return items.some((item) => item.status === 'PENDING' || item.status === 'PROCESSING') ? 5000 : false;
    },
  });

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', type: 'SALES_PERFORMANCE', format: 'XLSX' },
  });

  const openForm = (report?: Report) => {
    setEditing(report ?? null);
    const filters = report?.filters ?? {};
    reset({
      name: report?.name ?? '',
      type: report?.type ?? 'SALES_PERFORMANCE',
      format: report?.format ?? 'XLSX',
      from: filters.from ? filters.from.slice(0, 10) : '',
      to: filters.to ? filters.to.slice(0, 10) : '',
      ownerId: filters.ownerId ?? '',
      teamId: filters.teamId ?? '',
      status: filters.status ?? '',
      entity: filters.entity,
    });
    setFormOpen(true);
  };

  const submit = async (values: FormValues) => {
    if (values.type === 'CUSTOM' && !values.entity) {
      toast.error('CUSTOM reports require an entity selection.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: values.name,
        type: values.type,
        format: values.format,
        filters: {
          from: values.from ? new Date(`${values.from}T00:00:00`).toISOString() : undefined,
          to: values.to ? new Date(`${values.to}T23:59:59.999`).toISOString() : undefined,
          ownerId: values.ownerId || undefined,
          teamId: values.teamId || undefined,
          status: values.status || undefined,
          entity: values.type === 'CUSTOM' ? values.entity : undefined,
        },
      };
      if (editing) await reportsApi.update(editing.id, payload);
      else await reportsApi.create(payload);
      toast.success(editing ? 'Report updated and re-queued.' : 'Report queued for generation.');
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      setFormOpen(false);
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (report: Report) => {
    setDownloading(report.id);
    try {
      await downloadFile(`/reports/${report.id}/download`, `${report.name.replace(/[^a-z0-9_-]/gi, '_')}.${report.format.toLowerCase()}`);
      toast.success('Download started.');
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setDownloading(null);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await reportsApi.remove(deleting.id);
      toast.success('Report deleted.');
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Reports</h2>
          <p className="mt-1 text-sm text-muted-foreground">Server-generated Excel, CSV and PDF exports.</p>
        </div>
        {canWrite && <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> New report</Button>}
      </div>

      <Card>
        <div className="flex items-center gap-3 border-b border-border p-4">
          <div className="w-56">
            <SelectField
              value={type}
              onChange={(value) => { setType(value); setPage(1); }}
              options={REPORT_TYPES.map((item) => ({ value: item, label: formatSource(item) }))}
              placeholder="All report types"
            />
          </div>
          <Button variant="ghost" size="sm" onClick={() => void list.refetch()}><RefreshCw className="h-4 w-4" /> Refresh</Button>
        </div>
        <div className="p-4">
          {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
            : list.isPending ? <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
            : (list.data?.data ?? []).length === 0 ? <EmptyState message="No reports generated yet. Create one to export real CRM records." />
            : (
              <ul className="space-y-2">
                {list.data?.data.map((report) => (
                  <li key={report.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 p-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileBarChart className="h-4 w-4" /></div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{report.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatSource(report.type)} · {report.format} · {report.recordCount !== null && report.recordCount !== undefined ? `${report.recordCount} records` : 'count pending'} · {formatDate(report.createdAt)}
                      </p>
                      {report.error && <p className="truncate text-xs text-destructive">{report.error}</p>}
                    </div>
                    <Badge variant={report.status === 'COMPLETED' ? 'success' : report.status === 'FAILED' ? 'destructive' : 'secondary'}>
                      {report.status.toLowerCase()}
                    </Badge>
                    <div className="flex gap-1">
                      {report.status === 'COMPLETED' && report.fileKey && (
                        <Button variant="ghost" size="sm" disabled={downloading === report.id} onClick={() => void handleDownload(report)}>
                          <Download className="h-4 w-4" /> Download
                        </Button>
                      )}
                      {canWrite && <Button aria-label="Edit report" variant="ghost" size="sm" onClick={() => openForm(report)}><Pencil className="h-4 w-4" /></Button>}
                      {canWrite && <Button aria-label="Delete report" variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(report)}><Trash2 className="h-4 w-4" /></Button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span>{list.data?.meta?.total ?? 0} reports</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1 || list.isPending} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span>Page {page}</span>
            <Button variant="outline" size="sm" disabled={!list.data?.meta?.hasNext || list.isPending} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit report' : 'New report'}</DialogTitle>
            <DialogDescription>Reports are generated by the backend worker and can be downloaded when completed.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" error={errors.name?.message} className="sm:col-span-2"><Input {...register('name')} /></FormField>
            <FormField label="Type" error={errors.type?.message}>
              <SelectField
                value={watch('type')}
                onChange={(value) => setValue('type', value as ReportType)}
                options={REPORT_TYPES.map((item) => ({ value: item, label: formatSource(item) }))}
                placeholder="Select type"
              />
            </FormField>
            <FormField label="Format" error={errors.format?.message}>
              <SelectField
                value={watch('format')}
                onChange={(value) => setValue('format', value as ReportFormat)}
                options={REPORT_FORMATS.map((item) => ({ value: item, label: item }))}
                placeholder="Select format"
              />
            </FormField>
            <FormField label="From date"><Input type="date" {...register('from')} /></FormField>
            <FormField label="To date"><Input type="date" {...register('to')} /></FormField>
            <FormField label="Status filter" hint="Must match the selected report entity's enum.">
              <Input {...register('status')} placeholder="e.g. WON" />
            </FormField>
            <FormField label="Entity" hint="Required for CUSTOM reports.">
              <SelectField
                value={watch('entity') ?? ''}
                onChange={(value) => setValue('entity', (value || undefined) as FormValues['entity'])}
                options={[
                  { value: 'deal', label: 'Deal' },
                  { value: 'lead', label: 'Lead' },
                  { value: 'customer', label: 'Customer' },
                  { value: 'task', label: 'Task' },
                ]}
                placeholder="Not applicable"
              />
            </FormField>
            <div className="sm:col-span-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              Owner and team filters require their IDs; use the API or a future picker to supply them. Leave blank to include all records.
            </div>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save & re-queue' : 'Queue report'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Delete report?" description="The generated file will be removed from storage." busy={busy} onConfirm={() => void handleDelete()} />
    </div>
  );
}
