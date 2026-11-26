import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Network, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormField, SelectField } from '@/components/common/FormField';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { departmentsApi, type Department } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';

const schema = z.object({ name: z.string().trim().min(1, 'Name is required.'), description: z.string().trim().optional(), parentId: z.string().optional() });
type FormValues = z.infer<typeof schema>;

export function DepartmentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('departments:write');
  const canDelete = hasPermission('departments:delete');
  const [editing, setEditing] = useState<Department | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Department | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useQuery({ queryKey: ['departments'], queryFn: () => departmentsApi.list({ limit: 100 }) });
  const tree = useQuery({ queryKey: ['departments', 'tree'], queryFn: () => departmentsApi.tree() });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['departments'] });
    void queryClient.invalidateQueries({ queryKey: ['users'] });
  };
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: '' } });

  const openForm = (department?: Department) => {
    setEditing(department ?? null);
    reset(department ? { name: department.name, description: department.description ?? '', parentId: department.parentId ?? '' } : { name: '', description: '' });
    setFormOpen(true);
  };

  const submit = async (values: FormValues) => {
    setBusy(true);
    try {
      const payload = { name: values.name, description: values.description || undefined, parentId: values.parentId || undefined };
      if (editing) await departmentsApi.update(editing.id, payload);
      else await departmentsApi.create(payload);
      toast.success(editing ? 'Department updated.' : 'Department created.');
      refresh();
      setFormOpen(false);
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await departmentsApi.remove(deleting.id);
      toast.success('Department deleted.');
      setDeleting(null);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const childrenOf = (parentId: string | null) =>
    (tree.data?.data ?? []).filter((item) => item.parentId === parentId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-2xl font-semibold tracking-tight">Departments</h2><p className="mt-1 text-sm text-muted-foreground">Organisational structure and reporting lines.</p></div>
        {canWrite && <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> New department</Button>}
      </div>

      {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} /> : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <Card>
            <CardHeader><CardTitle className="text-sm">Organisation tree</CardTitle></CardHeader>
            <CardContent>
              {tree.isPending ? <Skeleton className="h-40 w-full" /> : tree.data?.data.length ? (
                <ul className="space-y-1">
                  {childrenOf(null).map((root) => (
                    <li key={root.id}>
                      <button type="button" className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent" onClick={() => navigate(`/departments/${root.id}`)}>{root.name}</button>
                      <ul className="ml-4 border-l border-border pl-3">
                        {childrenOf(root.id).map((child) => (
                          <li key={child.id}>
                            <button type="button" className="w-full rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-accent" onClick={() => navigate(`/departments/${child.id}`)}>{child.name}</button>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState message="No departments configured." />}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              {list.isPending ? <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}</div>
                : (list.data?.data ?? []).length === 0 ? <EmptyState message="No departments yet." />
                : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {list.data?.data.map((department) => (
                      <div key={department.id} className="cursor-pointer rounded-lg border border-border p-4 transition-shadow hover:shadow-md" onClick={() => navigate(`/departments/${department.id}`)}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2"><Network className="h-4 w-4 text-primary" /><p className="font-medium">{department.name}</p></div>
                          <div className="flex gap-1" onClick={(event) => event.stopPropagation()}>
                            {canWrite && <Button variant="ghost" size="sm" onClick={() => openForm(department)}><Pencil className="h-3.5 w-3.5" /></Button>}
                            {canDelete && <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(department)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                          </div>
                        </div>
                        <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{department.description || 'No description.'}</p>
                        <div className="mt-3 flex gap-2">
                          <Badge variant="secondary">{department._count?.users ?? 0} employees</Badge>
                          {department.parent && <Badge variant="outline">Parent: {department.parent.name}</Badge>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? 'Edit department' : 'New department'}</DialogTitle><DialogDescription>Parent departments can be changed later. Managers are not editable through this interface.</DialogDescription></DialogHeader>
          <form onSubmit={handleSubmit(submit)} className="space-y-4">
            <FormField label="Name" error={errors.name?.message}><Input {...register('name')} /></FormField>
            <FormField label="Description" error={errors.description?.message}><Textarea rows={3} {...register('description')} /></FormField>
            <FormField label="Parent department" error={errors.parentId?.message}>
              <SelectField value={watch('parentId') ?? ''} onChange={(value) => setValue('parentId', value)} options={(list.data?.data ?? []).filter((item) => item.id !== editing?.id).map((item) => ({ value: item.id, label: item.name }))} placeholder="No parent" />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{editing ? 'Save changes' : 'Create department'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Delete department?" description="Child departments and employees must be reassigned before deletion." busy={busy} onConfirm={() => void handleDelete()} />
    </div>
  );
}
