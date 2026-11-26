import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, Filter, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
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
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import {
  notificationsApi,
  type NotificationRecord,
} from '@/lib/api/communications';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [unread, setUnread] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [viewing, setViewing] = useState<NotificationRecord | null>(null);
  const [deleting, setDeleting] = useState<NotificationRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const list = useQuery({
    queryKey: ['notifications', page, unread],
    queryFn: () =>
      notificationsApi.list({
        page,
        limit,
        sortOrder: 'desc',
        unread: unread === 'true' ? true : undefined,
      }),
    refetchInterval: 60_000,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const items = useMemo(() => {
    const source = list.data?.data ?? [];
    return source.filter((item) => {
      if (type && item.type !== type) return false;
      if (from && new Date(item.createdAt) < new Date(`${from}T00:00:00`)) return false;
      if (to && new Date(item.createdAt) > new Date(`${to}T23:59:59.999`)) return false;
      return true;
    });
  }, [list.data, type, from, to]);

  const types = useMemo(
    () => [...new Set((list.data?.data ?? []).map((item) => item.type))].sort(),
    [list.data],
  );

  const markRead = async (notification: NotificationRecord) => {
    setBusy(true);
    try {
      await notificationsApi.markRead(notification.id);
      toast.success('Notification marked as read.');
      refresh();
      if (viewing?.id === notification.id) setViewing(null);
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const markAll = async () => {
    setBusy(true);
    try {
      const result = await notificationsApi.markAllRead();
      toast.success(`${result.data.marked} notifications marked as read.`);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await notificationsApi.remove(deleting.id);
      toast.success('Notification deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const goToRecord = (notification: NotificationRecord) => {
    const data = notification.data ?? {};
    const target =
      typeof data.taskId === 'string'
        ? `/tasks/${data.taskId}`
        : typeof data.leadId === 'string'
          ? `/leads/${data.leadId}`
          : typeof data.dealId === 'string'
            ? `/deals/${data.dealId}`
            : typeof data.customerId === 'string'
              ? `/customers/${data.customerId}`
              : typeof data.contactId === 'string'
                ? `/contacts/${data.contactId}`
                : null;
    if (target) {
      navigate(target);
      setViewing(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Notifications</h2>
          <p className="mt-1 text-sm text-muted-foreground">Updates from tasks, records and your workspace.</p>
        </div>
        <Button variant="outline" disabled={busy} onClick={() => void markAll()}>
          <CheckCheck className="h-4 w-4" /> Mark all read
        </Button>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <div className="w-40">
            <SelectField
              value={unread}
              onChange={(value) => { setUnread(value); setPage(1); }}
              options={[
                { value: 'true', label: 'Unread only' },
                { value: 'false', label: 'Read only' },
              ]}
              placeholder="All notifications"
            />
          </div>
          <div className="w-40">
            <SelectField
              value={type}
              onChange={setType}
              options={types.map((item) => ({ value: item, label: item }))}
              placeholder="All types"
            />
          </div>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="w-40" aria-label="From date" />
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="w-40" aria-label="To date" />
        </div>

        {list.isError ? (
          <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
        ) : list.isPending ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-16 w-full" />)}
          </div>
        ) : items.length === 0 ? (
          <EmptyState message="No notifications match your filters." />
        ) : (
          <ul className="divide-y divide-border/60">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setViewing(item);
                    if (!item.readAt) void markRead(item);
                  }}
                  className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-accent/50 ${
                    !item.readAt ? 'bg-primary/5' : ''
                  }`}
                >
                  <div className={`mt-1 h-2 w-2 shrink-0 rounded-full ${!item.readAt ? 'bg-primary' : 'bg-transparent'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium">{item.title}</p>
                      <Badge variant="secondary" className="text-[10px]">{item.channel.toLowerCase()}</Badge>
                      {item.status === 'FAILED' && <Badge variant="destructive" className="text-[10px]">failed</Badge>}
                    </div>
                    {item.body && <p className="mt-1 truncate text-xs text-muted-foreground">{item.body}</p>}
                    <p className="mt-1 text-[11px] text-muted-foreground">{formatDate(item.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 gap-1" onClick={(event) => event.stopPropagation()}>
                    {!item.readAt && (
                      <Button variant="ghost" size="icon" disabled={busy} onClick={() => void markRead(item)} aria-label="Mark read">
                        <CheckCheck className="h-4 w-4" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleting(item)} aria-label="Delete notification">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span>{list.data?.meta?.total ?? 0} notifications</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1 || list.isPending} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span>Page {page} of {Math.max(1, Math.ceil((list.data?.meta?.total ?? 0) / limit))}</span>
            <Button variant="outline" size="sm" disabled={!list.data?.meta?.hasNext || list.isPending} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      </Card>

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewing?.title}</DialogTitle>
            <DialogDescription>{viewing ? `${viewing.type} · ${formatDate(viewing.createdAt)}` : ''}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="whitespace-pre-wrap">{viewing?.body || 'No message body.'}</p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{viewing?.channel.toLowerCase()}</Badge>
              <Badge variant={viewing?.status === 'FAILED' ? 'destructive' : 'outline'}>{viewing?.status.toLowerCase()}</Badge>
            </div>
            {viewing?.error && <p className="text-xs text-destructive">{viewing.error}</p>}
          </div>
          <DialogFooter>
            {viewing && Object.keys(viewing.data ?? {}).some((key) => key.endsWith('Id')) && (
              <Button onClick={() => goToRecord(viewing)}>Open related record</Button>
            )}
            <Button variant="outline" onClick={() => setViewing(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete notification?"
        description="This notification will be permanently removed."
        confirmLabel="Delete"
        busy={busy}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
