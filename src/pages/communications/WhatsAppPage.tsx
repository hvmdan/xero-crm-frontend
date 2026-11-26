import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Plus, Search, Send } from 'lucide-react';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { whatsappApi, WHATSAPP_STATUSES, type WhatsAppMessage } from '@/lib/api/communications';
import { customersApi } from '@/lib/api/customers';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

const schema = z.object({
  to: z.string().trim().min(1, 'Recipient phone number is required.'),
  body: z.string().trim().min(1, 'Message is required.'),
  templateName: z.string().trim().optional(),
  customerId: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export function WhatsAppPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canSend = hasPermission('whatsapp:send');
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState('');
  const [status, setStatus] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [viewing, setViewing] = useState<WhatsAppMessage | null>(null);
  const [sending, setSending] = useState(false);

  const messages = useQuery({
    queryKey: ['whatsapp', page],
    queryFn: () => whatsappApi.messages({ page, limit, sortOrder: 'desc' }),
  });
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => customersApi.list({ limit: 100 }),
    enabled: composeOpen && hasPermission('customers:read'),
  });

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { to: '', body: '', templateName: '', customerId: '' },
  });

  const items = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (messages.data?.data ?? []).filter((message) => {
      if (direction && message.direction !== direction) return false;
      if (status && message.status !== status) return false;
      if (!term) return true;
      const body = typeof message.content?.body === 'string' ? message.content.body : '';
      return [message.to, message.templateName, body].some((value) => value?.toLowerCase().includes(term));
    });
  }, [messages.data, search, direction, status]);

  const send = async (values: FormValues) => {
    if (sending) return;
    setSending(true);
    try {
      await whatsappApi.send({
        to: values.to,
        content: { body: values.body, language: { code: 'en' } },
        templateName: values.templateName || undefined,
        customerId: values.customerId || undefined,
      });
      toast.info('Message queued for delivery. Meta delivery is not yet confirmed.');
      setComposeOpen(false);
      reset({ to: '', body: '', templateName: '', customerId: '' });
      void queryClient.invalidateQueries({ queryKey: ['whatsapp'] });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">WhatsApp</h2>
          <p className="mt-1 text-sm text-muted-foreground">Messages through the connected Meta Cloud number.</p>
        </div>
        {canSend && <Button onClick={() => setComposeOpen(true)}><Plus className="h-4 w-4" /> New message</Button>}
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search number or message…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <div className="w-40">
            <SelectField
              value={direction}
              onChange={setDirection}
              options={[
                { value: 'OUTBOUND', label: 'Outbound' },
                { value: 'INBOUND', label: 'Inbound' },
              ]}
              placeholder="All directions"
            />
          </div>
          <div className="w-40">
            <SelectField
              value={status}
              onChange={setStatus}
              options={WHATSAPP_STATUSES.map((item) => ({ value: item, label: item.toLowerCase() }))}
              placeholder="All statuses"
            />
          </div>
        </div>
        <div className="p-4">
          {messages.isError ? <ErrorState message={toMessage(messages.error)} onRetry={() => void messages.refetch()} />
            : messages.isPending ? <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
            : items.length === 0 ? <EmptyState message="No WhatsApp messages found." />
            : (
              <ul className="space-y-2">
                {items.map((message) => {
                  const body = typeof message.content?.body === 'string' ? message.content.body : message.templateName || 'Template message';
                  return (
                    <li key={message.id}>
                      <button type="button" onClick={() => setViewing(message)} className="flex w-full items-start gap-3 rounded-lg border border-border/60 p-3 text-left transition-colors hover:bg-accent/50">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600"><MessageCircle className="h-4 w-4" /></div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium">{message.direction === 'INBOUND' ? 'From' : 'To'} {message.to}</p>
                            <Badge variant="outline" className="text-[10px]">{message.direction.toLowerCase()}</Badge>
                          </div>
                          <p className="mt-1 truncate text-xs text-muted-foreground">{body}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <Badge variant={message.status === 'FAILED' ? 'destructive' : message.status === 'READ' || message.status === 'DELIVERED' ? 'success' : message.status === 'SENT' ? 'default' : 'secondary'}>
                            {message.status.toLowerCase()}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">{formatDate(message.createdAt)}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span>{messages.data?.meta?.total ?? 0} messages</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1 || messages.isPending} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span>Page {page}</span>
            <Button variant="outline" size="sm" disabled={!messages.data?.meta?.hasNext || messages.isPending} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      </Card>

      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>New WhatsApp message</DialogTitle>
            <DialogDescription>
              Text messages may only be sent inside Meta's 24-hour window. Outside it, use an approved template name.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(send)} className="grid gap-4">
            <div>
              <label className="text-sm font-medium">Recipient number</label>
              <div className="mt-1.5"><Input {...register('to')} placeholder="+15551234567" /></div>
              {errors.to && <p className="mt-1 text-xs text-destructive">{errors.to.message}</p>}
              {customers.data?.data.length ? (
                <div className="mt-2">
                  <SelectField
                    value={watch('customerId') ?? ''}
                    onChange={(value) => {
                      setValue('customerId', value);
                      const customer = customers.data?.data.find((item) => item.id === value);
                      if (customer?.phone) setValue('to', customer.phone);
                    }}
                    options={customers.data.data.filter((item) => item.phone).map((item) => ({
                      value: item.id,
                      label: `${item.companyName || `${item.firstName} ${item.lastName ?? ''}`} · ${item.phone}`,
                    }))}
                    placeholder="Select a customer"
                  />
                </div>
              ) : null}
            </div>
            <div>
              <label className="text-sm font-medium">Approved template name (optional)</label>
              <div className="mt-1.5"><Input {...register('templateName')} placeholder="e.g. order_update" /></div>
            </div>
            <div>
              <label className="text-sm font-medium">Message</label>
              <div className="mt-1.5"><Textarea rows={5} {...register('body')} /></div>
              {errors.body && <p className="mt-1 text-xs text-destructive">{errors.body.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setComposeOpen(false)} disabled={sending}>Cancel</Button>
              <Button type="submit" disabled={sending}>
                {sending ? 'Queueing…' : <><Send className="h-4 w-4" /> Queue message</>}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewing?.direction === 'INBOUND' ? 'Inbound message' : 'Outbound message'}</DialogTitle>
            <DialogDescription>{viewing ? `${viewing.to} · ${formatDate(viewing.createdAt)}` : ''}</DialogDescription>
          </DialogHeader>
          <p className="whitespace-pre-wrap text-sm">
            {typeof viewing?.content?.body === 'string' ? viewing.content.body : viewing?.templateName || 'No content'}
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge variant="outline">Status: {viewing?.status.toLowerCase()}</Badge>
            {viewing?.providerMessageId && <Badge variant="outline">Provider ID: {viewing.providerMessageId}</Badge>}
            {viewing?.customerId && <Badge variant="outline">Customer linked</Badge>}
          </div>
          {viewing?.error && <p className="text-xs text-destructive">{viewing.error}</p>}
          {viewing?.status === 'QUEUED' && <p className="text-xs text-muted-foreground">Queued locally; Meta delivery has not been confirmed.</p>}
          <DialogFooter><Button variant="outline" onClick={() => setViewing(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
