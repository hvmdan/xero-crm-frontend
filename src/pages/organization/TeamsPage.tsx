import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormField } from '@/components/common/FormField';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { teamsApi, type Team } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';

const schema = z.object({ name: z.string().trim().min(1, 'Name is required.'), description: z.string().trim().optional() });
type FormValues = z.infer<typeof schema>;

export function TeamsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('teams:write');
  const canDelete = hasPermission('teams:delete');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [editing, setEditing] = useState<Team | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Team | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => { setDebounced(search); }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const list = useQuery({
    queryKey: ['teams', debounced],
    queryFn: () => teamsApi.list({ search: debounced || undefined, limit: 100 }),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['teams'] });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: '' } });

  const openForm = (team?: Team) => {
    setEditing(team ?? null);
    reset(team ? { name: team.name, description: team.description ?? '' } : { name: '', description: '' });
    setFormOpen(true);
  };

  const submit = async (values: FormValues) => {
    setBusy(true);
    try {
      if (editing) await teamsApi.update(editing.id, values);
      else await teamsApi.create({ name: values.name, description: values.description });
      toast.success(editing ? 'Team updated.' : 'Team created.');
      refresh();
      setFormOpen(false);
    } catch (error) {
      toast.error(toMessage(error));
    } finally { setBusy(false); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await teamsApi.remove(deleting.id);
      toast.success('Team deleted.');
      setDeleting(null);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-2xl font-semibold tracking-tight">Teams</h2><p className="mt-1 text-sm text-muted-foreground">Groups of employees working together.</p></div>
        {canWrite && <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> New team</Button>}
      </div>

      <Card>
        <div className="relative border-b border-border p-4">
          <Search className="absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search teams…" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="p-4">
          {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
            : list.isPending ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-40 rounded-lg" />)}</div>
            : (list.data?.data ?? []).length === 0 ? <EmptyState message="No teams yet. Create one to group your employees." />
            : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.data?.data.map((team) => (
                  <Card key={team.id} className="cursor-pointer p-5 transition-shadow hover:shadow-lg" onClick={() => navigate(`/teams/${team.id}`)}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Users className="h-4 w-4" /></div>
                        <p className="font-semibold">{team.name}</p>
                      </div>
                      <div className="flex gap-1" onClick={(event) => event.stopPropagation()}>
                        {canWrite && <Button variant="ghost" size="sm" onClick={() => openForm(team)}>Edit</Button>}
                        {canDelete && <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(team)}><Trash2 className="h-4 w-4" /></Button>}
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-muted-foreground">{team.description || 'No description provided.'}</p>
                    <div className="mt-4 flex gap-4 border-t border-border pt-3 text-xs text-muted-foreground">
                      <span>{team._count?.members ?? 0} members</span>
                      <span>{team._count?.customers ?? 0} customers</span>
                      <span>{team._count?.deals ?? 0} deals</span>
                    </div>
                  </Card>
                ))}
              </div>
            )}
        </div>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? 'Edit team' : 'New team'}</DialogTitle><DialogDescription>Members can be added from the team detail page.</DialogDescription></DialogHeader>
          <form onSubmit={handleSubmit(submit)} className="space-y-4">
            <FormField label="Name" error={errors.name?.message}><Input {...register('name')} /></FormField>
            <FormField label="Description" error={errors.description?.message}><Textarea rows={3} {...register('description')} /></FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
              <Button type="submit" disabled={busy}>{editing ? 'Save changes' : 'Create team'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Delete team?" description="All team memberships will be removed. This cannot be undone." busy={busy} onConfirm={() => void handleDelete()} />
    </div>
  );
}
