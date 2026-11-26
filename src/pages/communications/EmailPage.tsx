import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Plus, Search, Send } from 'lucide-react';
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
import { emailApi, EMAIL_STATUSES, type EmailMessage } from '@/lib/api/communications';
import { contactsApi, customersApi } from '@/lib/api/customers';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

const schema = z.object({
  to: z.string().trim().email('Enter a valid recipient address.'),
  subject: z.string().trim().min(1, 'Subject is required.').max(300),
  body: z.string().trim().min(1, 'Message body is required.'),
  templateSlug: z.string().optional(),
  customerId: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export function EmailPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canSend = hasPermission('email:send');
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [viewing, setViewing] = useState<EmailMessage | null>(null);
  const [sending, setSending] = useState(false);

  const messages = useQuery({
    queryKey: ['email', 'messages', page],
    queryFn: () => emailApi.messages({ page, limit, sortOrder: 'desc' }),
  });
  const templates = useQuery({
    queryKey: ['email', 'templates'],
    queryFn: () => emailApi.templates(),
    enabled: composeOpen && hasPermission('email:read'),
  });
  const contacts = useQuery({
    queryKey: ['contacts', 'options'],
    queryFn: () => contactsApi.listContacts({ limit: 100 }),
    enabled: composeOpen && hasPermission('contacts:read'),
  });
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => customersApi.list({ limit: 100 }),
    enabled: composeOpen && hasPermission('customers:read'),
  });

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { to: '', subject: '', body: '', templateSlug: '', customerId: '' },
  });

  const items = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (messages.data?.data ?? []).filter((message) => {
      if (status && message.status !== status) return false;
      if (!term) return true;
      return [message.to, message.subject, message.from].some((value) => value?.toLowerCase().includes(term));
    });
  }, [messages.data, search, status]);

  const openCompose = () => {
    reset({ to: '', subject: '', body: '', templateSlug: '', customerId: '' });
    setComposeOpen(true);
  };

  const send = async (values: FormValues) => {
    if (sending) return;
    setSending(true);
    try {
      const template = templates.data?.data.find((item) => item.slug === values.templateSlug);
      const result = await emailApi.send({
        to: values.to,
        subject: template?.subject ?? values.subject,
        html: `<p>${values.body.replace(/\n/g, '<br/>')}</p>`,
        templateSlug: values.templateSlug || undefined,
        customerId: values.customerId || undefined,
      });
      toast.info(
        result.data.status === 'QUEUED'
          ? 'Email queued for background delivery. Delivery is not yet confirmed.'
          : 'Email submitted.',
      );
      setComposeOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['email'] });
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
          <h2 className="text-2xl font-semibold tracking-tight">Email</h2>
          <p className="mt-1 text-sm text-muted-foreground">Outbound messages and provider delivery status.</p>
        </div>
        {canSend && <Button onClick={openCompose}><Plus className="h-4 w-4" /> Compose</Button>}
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search recipient or subject…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <div className="w-44">
            <SelectField
              value={status}
              onChange={setStatus}
              options={EMAIL_STATUSES.map((item) => ({ value: item, label: item.toLowerCase() }))}
              placeholder="All statuses"
            />
          </div>
        </div>
        <div className="p-4">
          {messages.isError ? <ErrorState message={toMessage(messages.error)} onRetry={() => void messages.refetch()} />
            : messages.isPending ? <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
            : items.length === 0 ? <EmptyState message="No email messages found." />
            : (
              <ul className="space-y-2">
                {items.map((message) => (
                  <li key={message.id}>
                    <button type="button" onClick={() => setViewing(message)} className="flex w-full items-start gap-3 rounded-lg border border-border/60 p-3 text-left transition-colors hover:bg-accent/50">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Mail className="h-4 w-4" /></div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{message.subject}</p>
                        <p className="truncate text-xs text-muted-foreground">To {message.to} · {formatDate(message.createdAt)}</p>
                      </div>
                      <Badge variant={message.status === 'DELIVERED' ? 'success' : message.status === 'FAILED' || message.status === 'BOUNCED' ? 'destructive' : message.status === 'SENT' ? 'default' : 'secondary'}>
                        {message.status.toLowerCase()}
                      </Badge>
                    </button>
                  </li>
                ))}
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
            <DialogTitle>Compose email</DialogTitle>
            <DialogDescription>Messages are queued for background delivery. Queued is not the same as delivered.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(send)} className="grid gap-4">
            <div>
              <label className="text-sm font-medium">Recipient</label>
              <div className="mt-1.5">
                <Input {...register('to')} placeholder="client@example.com" />
              </div>
              {errors.to && <p className="mt-1 text-xs text-destructive">{errors.to.message}</p>}
              {contacts.data?.data.length ? (
                <SelectField
                  value=""
                  onChange={(value) => setValue('to', value)}
                  options={contacts.data.data.filter((item) => item.email).map((item) => ({
                    value: item.email!,
                    label: `${item.firstName} ${item.lastName ?? ''} · ${item.email}`,
                  }))}
                  placeholder="Or choose a contact"
                />
              ) : null}
              {customers.data?.data.length ? (
                <SelectField
                  value={watch('customerId') ?? ''}
                  onChange={(value) => setValue('customerId', value)}
                  options={customers.data.data.map((item) => ({
                    value: item.id,
                    label: item.companyName || `${item.firstName} ${item.lastName ?? ''}`.trim(),
                  }))}
                  placeholder="Link to a customer (optional)"
                />
              ) : null}
            </div>
            {templates.data?.data.length ? (
              <div>
                <label className="text-sm font-medium">Template (optional)</label>
                <div className="mt-1.5">
                  <SelectField
                    value={watch('templateSlug') ?? ''}
                    onChange={(value) => setValue('templateSlug', value)}
                    options={templates.data.data.filter((item) => item.isActive).map((item) => ({ value: item.slug, label: item.name }))}
                    placeholder="No template"
                  />
                </div>
              </div>
            ) : null}
            <div>
              <label className="text-sm font-medium">Subject</label>
              <div className="mt-1.5"><Input {...register('subject')} /></div>
              {errors.subject && <p className="mt-1 text-xs text-destructive">{errors.subject.message}</p>}
            </div>
            <div>
              <label className="text-sm font-medium">Message</label>
              <div className="mt-1.5"><Textarea rows={6} {...register('body')} /></div>
              {errors.body && <p className="mt-1 text-xs text-destructive">{errors.body.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setComposeOpen(false)} disabled={sending}>Cancel</Button>
              <Button type="submit" disabled={sending}>
                {sending ? 'Queueing…' : <><Send className="h-4 w-4" /> Queue email</>}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{viewing?.subject}</DialogTitle>
            <DialogDescription>To {viewing?.to} · {viewing ? formatDate(viewing.createdAt) : ''}</DialogDescription>
          </DialogHeader>
          <div className="max-h-80 overflow-y-auto whitespace-pre-wrap text-sm scrollbar-thin">{viewing?.text || viewing?.html || 'No message body available.'}</div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge variant="outline">Status: {viewing?.status.toLowerCase()}</Badge>
            <Badge variant="outline">Attempts: {viewing?.attempts ?? 0}</Badge>
            {viewing?.sentAt && <Badge variant="outline">Sent {formatDate(viewing.sentAt)}</Badge>}
          </div>
          {viewing?.lastError && <p className="text-xs text-destructive">{viewing.lastError}</p>}
          {viewing?.status === 'QUEUED' && <p className="text-xs text-muted-foreground">This message is queued; delivery has not been confirmed by the provider.</p>}
          <DialogFooter><Button variant="outline" onClick={() => setViewing(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
