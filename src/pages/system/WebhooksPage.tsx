import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, RefreshCw, Trash2, Webhook } from 'lucide-react';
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
  webhooksApi,
  type WebhookCreateResult,
  type WebhookDelivery,
  type WebhookRecord,
} from '@/lib/api/system';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

export function WebhooksPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('webhooks:write');
  const [tab, setTab] = useState<'subscriptions' | 'deliveries'>('subscriptions');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WebhookRecord | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState('lead.created, deal.won');
  const [secret, setSecret] = useState('');
  const [created, setCreated] = useState<WebhookCreateResult | null>(null);
  const [deleting, setDeleting] = useState<WebhookRecord | null>(null);
  const [deliveryStatus, setDeliveryStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const list = useQuery({ queryKey: ['webhooks'], queryFn: () => webhooksApi.list({ limit: 100 }) });
  const deliveries = useQuery({
    queryKey: ['webhooks', 'deliveries', deliveryStatus],
    queryFn: () => webhooksApi.deliveries({ limit: 30, status: deliveryStatus || undefined }),
    enabled: tab === 'deliveries' && hasPermission('webhooks:read'),
    refetchInterval: 10_000,
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['webhooks'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const openForm = (record?: WebhookRecord) => {
    setEditing(record ?? null);
    setName(record?.name ?? '');
    setUrl(record?.url ?? '');
    setEvents(record?.events.join(', ') ?? 'lead.created, deal.won');
    setSecret('');
    setFormOpen(true);
  };

  const submit = async () => {
    const parsedEvents = events.split(',').map((item) => item.trim()).filter(Boolean);
    if (!name.trim() || !url.trim() || parsedEvents.length === 0) {
      toast.error('Name, URL and at least one event are required.');
      return;
    }
    if (secret && secret.length < 32) {
      toast.error('A custom secret must be at least 32 characters.');
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await webhooksApi.update(editing.id, { name, url, events: parsedEvents, ...(secret ? { secret } : {}) });
        toast.success('Webhook updated.');
      } else {
        const result = await webhooksApi.create({ name, url, events: parsedEvents, ...(secret ? { secret } : {}) });
        setCreated(result.data);
        toast.success('Webhook created.');
      }
      setFormOpen(false);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (record: WebhookRecord) => {
    setBusy(true);
    try {
      await webhooksApi.update(record.id, { status: record.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' });
      toast.success('Webhook status updated.');
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const retry = async (delivery: WebhookDelivery) => {
    setBusy(true);
    try {
      await webhooksApi.retryDelivery(delivery.id);
      toast.success('Delivery queued for retry.');
      void queryClient.invalidateQueries({ queryKey: ['webhooks', 'deliveries'] });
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
      await webhooksApi.remove(deleting.id);
      toast.success('Webhook deleted.');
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
          <h2 className="text-2xl font-semibold tracking-tight">Webhooks</h2>
          <p className="mt-1 text-sm text-muted-foreground">Signed event delivery to external systems.</p>
        </div>
        {canWrite && <Button onClick={() => openForm()}><Plus className="h-4 w-4" /> New webhook</Button>}
      </div>

      <div className="flex gap-1 border-b border-border">
        {(['subscriptions', 'deliveries'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`border-b-2 px-3 py-2 text-sm font-medium capitalize ${tab === item ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400">
        Stored signing secrets are never displayed. A generated secret is shown only once at creation. There is no test-delivery endpoint; use the delivery history to inspect real attempts.
      </div>

      {tab === 'subscriptions' ? (
        list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
          : list.isPending ? <div className="space-y-2">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
          : (list.data?.data ?? []).length === 0 ? <Card><EmptyState message="No webhook subscriptions configured." /></Card>
          : (
            <div className="space-y-2">
              {list.data?.data.map((hook) => (
                <Card key={hook.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Webhook className="h-4 w-4" /></div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{hook.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{hook.url}</p>
                    <div className="mt-1 flex flex-wrap gap-1">{hook.events.map((event) => <Badge key={event} variant="outline" className="text-[10px]">{event}</Badge>)}</div>
                  </div>
                  <Badge variant={hook.status === 'ACTIVE' ? 'success' : 'secondary'}>{hook.status.toLowerCase()}</Badge>
                  <span className="text-xs text-muted-foreground">{hook._count?.deliveries ?? 0} deliveries</span>
                  {canWrite && (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" disabled={busy} onClick={() => void toggle(hook)}>{hook.status === 'ACTIVE' ? 'Disable' : 'Enable'}</Button>
                      <Button variant="ghost" size="sm" onClick={() => openForm(hook)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(hook)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )
      ) : (
        <Card>
          <div className="flex items-center gap-3 border-b border-border p-4">
            <div className="w-48">
              <SelectField
                value={deliveryStatus}
                onChange={setDeliveryStatus}
                options={[
                  { value: 'SUCCESS', label: 'Success' },
                  { value: 'FAILED', label: 'Failed' },
                  { value: 'RETRYING', label: 'Retrying' },
                  { value: 'PENDING', label: 'Pending' },
                ]}
                placeholder="All deliveries"
              />
            </div>
            <Button variant="ghost" size="sm" onClick={() => void deliveries.refetch()}><RefreshCw className="h-4 w-4" /> Refresh</Button>
          </div>
          <div className="p-4">
            {deliveries.isError ? <ErrorState message={toMessage(deliveries.error)} onRetry={() => void deliveries.refetch()} />
              : deliveries.isPending ? <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
              : deliveries.data?.data.length ? (
                <ul className="space-y-2">
                  {deliveries.data.data.map((delivery) => (
                    <li key={delivery.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 p-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{delivery.event}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatDate(delivery.createdAt)} · {delivery.attempts} attempts · {delivery.responseCode ?? 'no response'}
                        </p>
                        {delivery.error && <p className="truncate text-xs text-destructive">{delivery.error}</p>}
                      </div>
                      <Badge variant={delivery.status === 'SUCCESS' ? 'success' : delivery.status === 'FAILED' ? 'destructive' : 'secondary'}>
                        {delivery.status.toLowerCase()}
                      </Badge>
                      {canWrite && delivery.status !== 'SUCCESS' && (
                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => void retry(delivery)}>Retry</Button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <EmptyState message="No webhook deliveries recorded." />}
          </div>
        </Card>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit webhook' : 'New webhook'}</DialogTitle>
            <DialogDescription>Payloads are signed with HMAC-SHA256 by the backend.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div><p className="mb-1.5 text-sm font-medium">Name</p><Input value={name} onChange={(event) => setName(event.target.value)} /></div>
            <div><p className="mb-1.5 text-sm font-medium">Endpoint URL</p><Input value={url} onChange={(event) => setUrl(event.target.value)} /></div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Events</p>
              <Textarea rows={3} value={events} onChange={(event) => setEvents(event.target.value)} />
              <p className="mt-1 text-xs text-muted-foreground">Comma-separated event names.</p>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Signing secret (optional)</p>
              <Input type="password" value={secret} onChange={(event) => setSecret(event.target.value)} placeholder="Leave blank to generate" />
              <p className="mt-1 text-xs text-muted-foreground">Minimum 32 characters. Never displayed after saving.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create webhook'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(created)} onOpenChange={(open) => !open && setCreated(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Copy the signing secret</DialogTitle><DialogDescription>Shown once. Store it in your receiving service.</DialogDescription></DialogHeader>
          <code className="block break-all rounded bg-muted p-3 text-sm">{created?.secret}</code>
          <DialogFooter><Button onClick={() => setCreated(null)}>I have copied it</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)} title="Delete webhook?" description="Event subscriptions and delivery history for this webhook will be removed." busy={busy} onConfirm={() => void handleDelete()} />
    </div>
  );
}
