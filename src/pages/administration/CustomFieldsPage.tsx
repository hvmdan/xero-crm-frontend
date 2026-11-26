import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
  CUSTOM_FIELD_ENTITIES,
  CUSTOM_FIELD_TYPES,
  customFieldsApi,
  type CustomFieldEntity,
  type CustomFieldRecord,
  type CustomFieldType,
  type CustomFieldPayload,
} from '@/lib/api/administration';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';

const schema = z.object({
  entity: z.enum(CUSTOM_FIELD_ENTITIES),
  name: z.string().trim().min(1, 'Name is required.'),
  label: z.string().trim().min(1, 'Label is required.'),
  type: z.enum(CUSTOM_FIELD_TYPES),
  isRequired: z.boolean().optional(),
  options: z.string().optional(),
  position: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export function CustomFieldsPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('settings:write');
  const [entity, setEntity] = useState('');
  const [editing, setEditing] = useState<CustomFieldRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<CustomFieldRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [valueDialog, setValueDialog] = useState(false);
  const [valueEntity, setValueEntity] = useState<CustomFieldEntity>('CUSTOMER');
  const [entityId, setEntityId] = useState('');
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});

  const list = useQuery({
    queryKey: ['custom-fields', entity],
    queryFn: () => customFieldsApi.list({ entity: (entity || undefined) as CustomFieldEntity | undefined, limit: 100 }),
  });
  const values = useQuery({
    queryKey: ['custom-fields', 'values', valueEntity, entityId],
    queryFn: () => customFieldsApi.values(valueEntity, entityId),
    enabled: valueDialog && Boolean(entityId),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['custom-fields'] });

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { entity: 'CUSTOMER', type: 'TEXT', options: '[]', position: '0', isRequired: false },
  });

  const openForm = (record?: CustomFieldRecord) => {
    setEditing(record ?? null);
    reset(record ? {
      entity: record.entity,
      name: record.name,
      label: record.label,
      type: record.type,
      isRequired: record.isRequired,
      options: JSON.stringify(record.options ?? [], null, 2),
      position: String(record.position ?? 0),
    } : { entity: 'CUSTOMER', type: 'TEXT', options: '[]', position: '0', isRequired: false });
    setFormOpen(true);
  };

  const submit = async (form: FormValues) => {
    let options: unknown[];
    try { options = JSON.parse(form.options || '[]'); if (!Array.isArray(options)) throw new Error(); }
    catch { toast.error('Options must be a JSON array.'); return; }
    const payload: CustomFieldPayload = {
      entity: form.entity,
      name: form.name,
      label: form.label,
      type: form.type,
      isRequired: form.isRequired ?? false,
      options,
      position: form.position ? Number(form.position) : 0,
    };
    setBusy(true);
    try {
      if (editing) await customFieldsApi.update(editing.id, payload);
      else await customFieldsApi.create(payload);
      toast.success(editing ? 'Custom field updated.' : 'Custom field created.');
      setFormOpen(false);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await customFieldsApi.remove(deleting.id);
      toast.success('Custom field deleted.');
      setDeleting(null);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const saveValues = async () => {
    if (!entityId) return;
    const entries = Object.entries(draftValues).filter(([, value]) => value !== '');
    if (!entries.length) { toast.info('No values to save.'); return; }
    setBusy(true);
    try {
      await customFieldsApi.setValues(valueEntity, entityId, entries.map(([fieldId, value]) => ({ fieldId, value })));
      toast.success('Custom field values saved.');
      setValueDialog(false);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-2xl font-semibold tracking-tight">Custom fields</h2><p className="mt-1 text-sm text-muted-foreground">Define extra attributes for CRM records.</p></div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setValueDialog(true)}>Manage values</Button>
          {canWrite && <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> New field</Button>}
        </div>
      </div>

      <Card>
        <div className="flex items-center gap-3 border-b border-border p-4">
          <div className="w-52">
            <SelectField value={entity} onChange={setEntity} options={CUSTOM_FIELD_ENTITIES.map((item) => ({ value: item, label: formatSource(item) }))} placeholder="All entities" />
          </div>
        </div>
        <div className="p-4">
          {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
            : list.isPending ? <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
            : (list.data?.data ?? []).length === 0 ? <EmptyState message="No custom fields defined for this entity." />
            : (
              <div className="space-y-2">
                {list.data?.data.map((field) => (
                  <div key={field.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 p-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><SlidersHorizontal className="h-4 w-4" /></div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{field.label} <span className="text-xs text-muted-foreground">({field.name})</span></p>
                      <p className="truncate text-xs text-muted-foreground">{formatSource(field.entity)} · position {field.position}{field.isRequired ? ' · required' : ''}</p>
                    </div>
                    <Badge variant="secondary">{formatSource(field.type)}</Badge>
                    {!field.isActive && <Badge variant="outline">inactive</Badge>}
                    {canWrite && (
                      <div className="flex gap-1">
                        <Button aria-label="Edit custom field" variant="ghost" size="sm" onClick={() => openForm(field)}><Pencil className="h-4 w-4" /></Button>
                        <Button aria-label="Delete custom field" variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(field)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
        </div>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? 'Edit custom field' : 'New custom field'}</DialogTitle><DialogDescription>Field types and names are validated by the backend.</DialogDescription></DialogHeader>
          <form onSubmit={handleSubmit(submit)} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><p className="mb-1.5 text-sm font-medium">Entity</p><SelectField value={watch('entity')} onChange={(v) => setValue('entity', v as CustomFieldEntity)} options={CUSTOM_FIELD_ENTITIES.map((item) => ({ value: item, label: formatSource(item) }))} placeholder="Select" /></div>
              <div><p className="mb-1.5 text-sm font-medium">Type</p><SelectField value={watch('type')} onChange={(v) => setValue('type', v as CustomFieldType)} options={CUSTOM_FIELD_TYPES.map((item) => ({ value: item, label: item }))} placeholder="Select" /></div>
            </div>
            <div><p className="mb-1.5 text-sm font-medium">Name (key)</p><Input {...register('name')} />{errors.name && <p className="mt-1 text-xs text-destructive">{errors.name.message}</p>}</div>
            <div><p className="mb-1.5 text-sm font-medium">Label</p><Input {...register('label')} />{errors.label && <p className="mt-1 text-xs text-destructive">{errors.label.message}</p>}</div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><p className="mb-1.5 text-sm font-medium">Options (JSON array)</p><Input {...register('options')} /></div>
              <div><p className="mb-1.5 text-sm font-medium">Position</p><Input type="number" {...register('position')} /></div>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('isRequired')} className="h-4 w-4 accent-violet-600" /> Required</label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{editing ? 'Save changes' : 'Create field'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={valueDialog} onOpenChange={setValueDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Manage custom field values</DialogTitle><DialogDescription>Values are stored against an existing CRM record ID.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <SelectField value={valueEntity} onChange={(v) => { setValueEntity(v as CustomFieldEntity); setDraftValues({}); }} options={CUSTOM_FIELD_ENTITIES.map((item) => ({ value: item, label: formatSource(item) }))} placeholder="Entity" />
            <Input placeholder="Record ID" value={entityId} onChange={(e) => setEntityId(e.target.value)} />
            {entityId && (values.data?.data ?? []).length > 0 && (
              <div className="space-y-2">
                {values.data?.data.map((item) => (
                  <div key={item.id} className="flex items-center gap-2 text-sm">
                    <span className="w-40 truncate">{item.field?.label ?? item.fieldId}</span>
                    <Input value={draftValues[item.fieldId] ?? String(item.value ?? '')} onChange={(e) => setDraftValues({ ...draftValues, [item.fieldId]: e.target.value })} />
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setValueDialog(false)}>Close</Button>
            {canWrite && <Button onClick={() => void saveValues()} disabled={busy || !entityId}>Save values</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Delete custom field?" description="Stored values for this field will be removed with it." busy={busy} onConfirm={() => void handleDelete()} />
    </div>
  );
}
