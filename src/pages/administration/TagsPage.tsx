import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Tags as TagsIcon, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { tagsApi, type TagRecord } from '@/lib/api/administration';
import { toMessage } from '@/lib/api/client';

export function TagsPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('settings:write');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<TagRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#6366f1');
  const [deleting, setDeleting] = useState<TagRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useQuery({
    queryKey: ['tags', 'manage', search],
    queryFn: () => tagsApi.list({ search: search || undefined, limit: 100 }),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['tags'] });

  const openForm = (record?: TagRecord) => {
    setEditing(record ?? null);
    setName(record?.name ?? '');
    setColor(record?.color ?? '#6366f1');
    setFormOpen(true);
  };

  const submit = async () => {
    if (!name.trim()) { toast.error('Tag name is required.'); return; }
    setBusy(true);
    try {
      if (editing) await tagsApi.update(editing.id, { name, color });
      else await tagsApi.create({ name, color });
      toast.success(editing ? 'Tag updated.' : 'Tag created.');
      setFormOpen(false);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await tagsApi.remove(deleting.id);
      toast.success('Tag deleted.');
      setDeleting(null);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-2xl font-semibold tracking-tight">Tags</h2><p className="mt-1 text-sm text-muted-foreground">Labels shared across customers, leads and deals.</p></div>
        {canWrite && <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> New tag</Button>}
      </div>

      <Card>
        <div className="border-b border-border p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search tags…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="p-4">
          {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
            : list.isPending ? <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
            : (list.data?.data ?? []).length === 0 ? <EmptyState message="No tags created yet." />
            : (
              <div className="flex flex-wrap gap-2">
                {list.data?.data.map((tag) => (
                  <div key={tag.id} className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: tag.color ?? '#6366f1' }} />
                    <span>{tag.name}</span>
                    <TagsIcon className="h-3.5 w-3.5 text-muted-foreground" />
                    {canWrite && (
                      <>
                        <button type="button" onClick={() => openForm(tag)} className="text-muted-foreground hover:text-foreground" aria-label={`Edit ${tag.name}`}><Pencil className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => setDeleting(tag)} className="text-destructive" aria-label={`Delete ${tag.name}`}><Trash2 className="h-3.5 w-3.5" /></button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
        </div>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? 'Edit tag' : 'New tag'}</DialogTitle><DialogDescription>Assign tags to records from customer, lead and deal forms.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><p className="mb-1.5 text-sm font-medium">Name</p><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><p className="mb-1.5 text-sm font-medium">Color</p><Input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={() => void submit()} disabled={busy}>{editing ? 'Save changes' : 'Create tag'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Delete tag?" description="The tag will be removed from all associated records." busy={busy} onConfirm={() => void handleDelete()} />
    </div>
  );
}
