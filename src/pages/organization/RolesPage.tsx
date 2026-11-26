import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormField } from '@/components/common/FormField';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { rbacApi, type RoleRecord } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';

const schema = z.object({ name: z.string().trim().min(1, 'Name is required.'), description: z.string().trim().optional() });
type FormValues = z.infer<typeof schema>;

export function RolesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission, hasRole } = useAuth();
  const canWrite = hasPermission('roles:write');
  const canDelete = hasPermission('roles:delete') || canWrite;
  const isAdmin = hasRole('ADMIN') || hasRole('SUPER_ADMIN');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [editing, setEditing] = useState<RoleRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<RoleRecord | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const list = useQuery({ queryKey: ['roles', debounced], queryFn: () => rbacApi.roles({ search: debounced || undefined, limit: 100 }) });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['roles'] });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: '' } });

  const privileged = (name: string) => name === 'ADMIN' || name === 'SUPER_ADMIN';
  const openForm = (role?: RoleRecord) => {
    if (role && privileged(role.name) && !isAdmin) {
      toast.error('Only administrators can edit privileged roles.');
      return;
    }
    setEditing(role ?? null);
    reset(role ? { name: role.name, description: role.description ?? '' } : { name: '', description: '' });
    setFormOpen(true);
  };

  const submit = async (values: FormValues) => {
    if (!isAdmin && privileged(values.name)) {
      toast.error('Only administrators can create privileged roles.');
      return;
    }
    setBusy(true);
    try {
      if (editing) await rbacApi.updateRole(editing.id, values);
      else await rbacApi.createRole({ name: values.name.toUpperCase(), description: values.description });
      toast.success(editing ? 'Role updated.' : 'Role created.');
      refresh();
      setFormOpen(false);
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await rbacApi.removeRole(deleting.id);
      toast.success('Role deleted.');
      setDeleting(null);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-2xl font-semibold tracking-tight">Roles & permissions</h2><p className="mt-1 text-sm text-muted-foreground">Control access across the workspace.</p></div>
        {canWrite && <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> New role</Button>}
      </div>

      <Card>
        <div className="relative border-b border-border p-4">
          <Search className="absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search roles…" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="p-4">
          {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
            : list.isPending ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-36 rounded-lg" />)}</div>
            : (list.data?.data ?? []).length === 0 ? <EmptyState message="No roles configured." />
            : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.data?.data.map((role) => (
                  <Card key={role.id} className="cursor-pointer p-5 transition-shadow hover:shadow-lg" onClick={() => navigate(`/roles/${role.id}`)}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /><p className="font-semibold">{role.name}</p></div>
                      <div className="flex gap-1" onClick={(event) => event.stopPropagation()}>
                        {canWrite && <Button variant="ghost" size="sm" disabled={!isAdmin && privileged(role.name)} onClick={() => openForm(role)}>Edit</Button>}
                        {canDelete && <Button variant="ghost" size="sm" className="text-destructive" disabled={role.isSystem || (!isAdmin && privileged(role.name))} onClick={() => setDeleting(role)}><Trash2 className="h-4 w-4" /></Button>}
                      </div>
                    </div>
                    <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm text-muted-foreground">{role.description || 'No description provided.'}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {role.isSystem && <Badge variant="secondary">System</Badge>}
                      <Badge variant="outline">{role.permissions.length} permissions</Badge>
                    </div>
                  </Card>
                ))}
              </div>
            )}
        </div>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? 'Edit role' : 'New role'}</DialogTitle><DialogDescription>Permissions are assigned on the role detail page.</DialogDescription></DialogHeader>
          <form onSubmit={handleSubmit(submit)} className="space-y-4">
            <FormField label="Name" error={errors.name?.message}><Input {...register('name')} /></FormField>
            <FormField label="Description" error={errors.description?.message}><Textarea rows={3} {...register('description')} /></FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{editing ? 'Save changes' : 'Create role'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Delete role?" description="The role must be unassigned from all users before deletion." busy={busy} onConfirm={() => void handleDelete()} />
    </div>
  );
}
