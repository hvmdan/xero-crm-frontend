import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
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
import { apiKeysApi, type ApiKeyCreateResult, type ApiKeyRecord } from '@/lib/api/system';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

export function ApiKeysPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('api-keys:write');
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState('customers:read, leads:read');
  const [expiresAt, setExpiresAt] = useState('');
  const [created, setCreated] = useState<ApiKeyCreateResult | null>(null);
  const [revoking, setRevoking] = useState<ApiKeyRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useQuery({ queryKey: ['api-keys'], queryFn: () => apiKeysApi.list({ limit: 100 }) });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['api-keys'] });

  const create = async () => {
    const parsed = scopes.split(',').map((item) => item.trim()).filter(Boolean);
    if (!name.trim() || parsed.length === 0) {
      toast.error('Name and at least one scope are required.');
      return;
    }
    setBusy(true);
    try {
      const result = await apiKeysApi.create({
        name,
        scopes: parsed,
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59.999`).toISOString() : undefined,
      });
      setCreated(result.data);
      setFormOpen(false);
      setName('');
      setScopes('customers:read, leads:read');
      setExpiresAt('');
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    if (!revoking) return;
    setBusy(true);
    try {
      await apiKeysApi.revoke(revoking.id);
      toast.success('API key revoked.');
      setRevoking(null);
      refresh();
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
          <h2 className="text-2xl font-semibold tracking-tight">API keys</h2>
          <p className="mt-1 text-sm text-muted-foreground">Scoped credentials for the external CRM API.</p>
        </div>
        {canWrite && <Button onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" /> Create key</Button>}
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        The plaintext key is shown once at creation. Only its hash is stored by the backend; hashes are never displayed here.
      </div>

      {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
        : list.isPending ? <div className="space-y-2">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
        : (list.data?.data ?? []).length === 0 ? <Card><EmptyState message="No API keys created yet." /></Card>
        : (
          <div className="space-y-2">
            {list.data?.data.map((key) => (
              <Card key={key.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><KeyRound className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{key.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Prefix {key.prefix}… · created {formatDate(key.createdAt)} · last used {key.lastUsedAt ? formatDate(key.lastUsedAt) : 'never'}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    Expires {key.expiresAt ? formatDate(key.expiresAt) : 'never'} · {key.scopes.join(', ')}
                  </p>
                </div>
                <Badge variant={key.status === 'ACTIVE' ? 'success' : 'destructive'}>{key.status.toLowerCase()}</Badge>
                {canWrite && key.status === 'ACTIVE' && (
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setRevoking(key)}><Trash2 className="h-4 w-4" /> Revoke</Button>
                )}
              </Card>
            ))}
          </div>
        )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Create API key</DialogTitle><DialogDescription>The secret will be displayed once after creation.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><p className="mb-1.5 text-sm font-medium">Name</p><Input value={name} onChange={(event) => setName(event.target.value)} /></div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Scopes</p>
              <Textarea rows={3} value={scopes} onChange={(event) => setScopes(event.target.value)} />
              <p className="mt-1 text-xs text-muted-foreground">Comma-separated, e.g. customers:read, leads:write</p>
            </div>
            <div><p className="mb-1.5 text-sm font-medium">Expires on (optional)</p><Input type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={() => void create()} disabled={busy}>{busy ? 'Creating…' : 'Create key'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(created)} onOpenChange={(open) => !open && setCreated(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Copy your API key now</DialogTitle><DialogDescription>This is the only time the secret will be shown.</DialogDescription></DialogHeader>
          <code className="block break-all rounded bg-muted p-3 text-sm">{created?.key}</code>
          <DialogFooter><Button onClick={() => setCreated(null)}>I have copied it</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(revoking)} onOpenChange={(open) => !open && setRevoking(null)} title="Revoke API key?" description="Requests using this key will stop working immediately." confirmLabel="Revoke" busy={busy} onConfirm={() => void revoke()} />
    </div>
  );
}
