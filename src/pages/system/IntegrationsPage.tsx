import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plug, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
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
  INTEGRATION_PROVIDERS,
  integrationsApi,
  type IntegrationProvider,
  type IntegrationRecord,
} from '@/lib/api/system';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { formatDate } from '@/lib/utils';

export function IntegrationsPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('integrations:write');
  const [editing, setEditing] = useState<IntegrationRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [provider, setProvider] = useState<IntegrationProvider>('SMTP');
  const [name, setName] = useState('');
  const [configText, setConfigText] = useState('{}');
  const [credentials, setCredentials] = useState('');
  const [deleting, setDeleting] = useState<IntegrationRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useQuery({ queryKey: ['integrations'], queryFn: () => integrationsApi.list({ limit: 100 }) });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['integrations'] });

  const openForm = (record?: IntegrationRecord) => {
    setEditing(record ?? null);
    setProvider(record?.provider ?? 'SMTP');
    setName(record?.name ?? '');
    setConfigText(JSON.stringify(record?.config ?? {}, null, 2));
    setCredentials('');
    setFormOpen(true);
  };

  const submit = async () => {
    let config: Record<string, unknown>;
    try {
      config = JSON.parse(configText) as Record<string, unknown>;
    } catch {
      toast.error('Configuration must be valid JSON.');
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await integrationsApi.update(editing.id, {
          name: name || undefined,
          config,
          ...(credentials ? { credentials } : {}),
        });
        toast.success('Integration updated.');
      } else {
        await integrationsApi.upsert({
          provider,
          name: name || undefined,
          config,
          ...(credentials ? { credentials } : {}),
        });
        toast.success('Integration configuration saved.');
      }
      setFormOpen(false);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (record: IntegrationRecord) => {
    setBusy(true);
    try {
      await integrationsApi.update(record.id, { status: record.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' });
      toast.success('Integration status updated.');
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
      await integrationsApi.remove(deleting.id);
      toast.success('Integration removed.');
      setDeleting(null);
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
          <h2 className="text-2xl font-semibold tracking-tight">Integrations</h2>
          <p className="mt-1 text-sm text-muted-foreground">Provider configuration stored by your tenant.</p>
        </div>
        {canWrite && <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> Configure provider</Button>}
      </div>

      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400">
        The backend stores integration configuration and encrypted credentials. It does not expose provider connection tests or sync execution here — status reflects the stored record only. Secrets are never returned after saving.
      </div>

      {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
        : list.isPending ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-40 rounded-lg" />)}</div>
        : (list.data?.data ?? []).length === 0 ? (
          <Card><EmptyState message="No integrations configured. Add a provider to store its configuration." /></Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.data?.data.map((record) => (
              <Card key={record.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Plug className="h-4 w-4" /></div>
                    <div>
                      <p className="font-semibold">{record.name || formatSource(record.provider)}</p>
                      <p className="text-xs text-muted-foreground">{record.provider}</p>
                    </div>
                  </div>
                  <Badge variant={record.status === 'ACTIVE' ? 'success' : record.status === 'ERROR' ? 'destructive' : 'secondary'}>
                    {record.status.toLowerCase()}
                  </Badge>
                </div>
                <div className="mt-4 space-y-1 text-xs text-muted-foreground">
                  <p>Config keys: {Object.keys(record.config ?? {}).length}</p>
                  <p>Last sync: {record.lastSyncAt ? formatDate(record.lastSyncAt) : '—'}</p>
                  {record.error && <p className="text-destructive">{record.error}</p>}
                  <p>Updated {formatDate(record.updatedAt)}</p>
                </div>
                {canWrite && (
                  <div className="mt-4 flex gap-1 border-t border-border pt-3">
                    <Button variant="ghost" size="sm" onClick={() => void toggleStatus(record)} disabled={busy}>
                      {record.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openForm(record)}><Pencil className="h-4 w-4" /> Edit</Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(record)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit integration' : 'Configure integration'}</DialogTitle>
            <DialogDescription>Credentials are encrypted at rest and never shown again.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {!editing && (
              <div>
                <p className="mb-1.5 text-sm font-medium">Provider</p>
                <SelectField
                  value={provider}
                  onChange={(value) => setProvider(value as IntegrationProvider)}
                  options={INTEGRATION_PROVIDERS.map((item) => ({ value: item, label: formatSource(item) }))}
                  placeholder="Select provider"
                />
              </div>
            )}
            <div><p className="mb-1.5 text-sm font-medium">Name</p><Input value={name} onChange={(event) => setName(event.target.value)} /></div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Configuration (JSON)</p>
              <Textarea rows={5} value={configText} onChange={(event) => setConfigText(event.target.value)} />
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Credentials</p>
              <Input type="password" value={credentials} onChange={(event) => setCredentials(event.target.value)} placeholder="Leave blank to keep existing" />
              <p className="mt-1 text-xs text-muted-foreground">Write-only. Never displayed after saving.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save configuration'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Remove integration?" description="The stored configuration and credentials will be deleted." busy={busy} onConfirm={() => void handleDelete()} />
    </div>
  );
}
