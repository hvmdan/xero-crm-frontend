import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  Mail,
  Pencil,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { AiInsightsPanel } from '@/components/ai/AiInsightsPanel';
import { CustomerFormDialog } from './CustomerFormDialog';
import { ContactFormDialog } from '@/pages/contacts/ContactFormDialog';
import { customersApi } from '@/lib/api/customers';
import { associationsApi } from '@/lib/api/associations';
import { toMessage } from '@/lib/api/client';
import { formatCurrency, formatSource } from '@/lib/dashboard';
import { cn, formatDate } from '@/lib/utils';

type Tab = 'contacts' | 'deals' | 'timeline' | 'notes';

export function CustomerDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState<Tab>('contacts');
  const [editing, setEditing] = useState(false);
  const [contactDialog, setContactDialog] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const customer = useQuery({
    queryKey: ['customers', id],
    queryFn: () => customersApi.get(id),
    enabled: Boolean(id),
  });
  const history = useQuery({
    queryKey: ['customers', id, 'history'],
    queryFn: () => customersApi.history(id),
    enabled: Boolean(id) && hasPermission('activities:read'),
  });
  const deals = useQuery({
    queryKey: ['customers', id, 'deals'],
    queryFn: () => associationsApi.dealsForCustomer(id),
    enabled: Boolean(id) && hasPermission('deals:read'),
  });
  const notes = useQuery({
    queryKey: ['customers', id, 'notes'],
    queryFn: () => associationsApi.notesForCustomer(id),
    enabled: Boolean(id) && hasPermission('notes:read'),
  });
  const tags = useQuery({
    queryKey: ['tags', 'options'],
    queryFn: () => associationsApi.tags(),
    enabled: editing && hasPermission('settings:read'),
  });
  const users = useQuery({
    queryKey: ['users', 'options'],
    queryFn: () => associationsApi.users(),
    enabled: editing && hasPermission('users:read'),
  });
  const teams = useQuery({
    queryKey: ['teams', 'options'],
    queryFn: () => associationsApi.teams(),
    enabled: editing && hasPermission('teams:read'),
  });

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['customers', id] });
  const record = customer.data?.data;

  const handleDelete = async () => {
    if (!record) return;
    setBusy(true);
    try {
      await customersApi.remove(record.id);
      toast.success('Customer deleted.');
      void queryClient.invalidateQueries({ queryKey: ['customers'] });
      navigate('/customers', { replace: true });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (customer.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    );
  }
  if (customer.isError || !record) {
    return (
      <ErrorState
        message={customer.error ? toMessage(customer.error) : 'Customer not found.'}
        onRetry={() => void customer.refetch()}
      />
    );
  }

  const tabs: Array<{ key: Tab; label: string; count?: number }> = [
    { key: 'contacts', label: 'Contacts', count: record._count?.contacts ?? record.contacts?.length ?? 0 },
    { key: 'deals', label: 'Deals', count: record._count?.deals },
    { key: 'timeline', label: 'Timeline', count: record._count?.activities },
    { key: 'notes', label: 'Notes', count: record._count?.notes },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/customers')} aria-label="Back to customers">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">
                {record.companyName || `${record.firstName} ${record.lastName ?? ''}`}
              </h2>
              <Badge variant={record.status === 'ACTIVE' ? 'success' : record.status === 'ARCHIVED' ? 'secondary' : 'warning'}>
                {record.status.toLowerCase()}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {record.type.toLowerCase()} account · Created {formatDate(record.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {hasPermission('customers:write') && (
            <>
              {hasPermission('contacts:write') && (
                <Button variant="outline" onClick={() => setContactDialog(true)}>
                  <Plus className="h-4 w-4" /> Contact
                </Button>
              )}
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
            </>
          )}
          {hasPermission('customers:delete') && (
            <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Business information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Info icon={Building2} label="Company" value={record.companyName || '—'} />
            <Info icon={Mail} label="Email" value={record.email || '—'} />
            <Info icon={Phone} label="Phone" value={record.phone || '—'} />
            <Info icon={Building2} label="Website" value={record.website || '—'} />
            <Info label="Industry" value={record.industry || '—'} />
            <Info label="Source" value={record.source ? formatSource(record.source) : '—'} />
            <Info label="Owner" value={record.owner ? `${record.owner.firstName} ${record.owner.lastName}` : 'Unassigned'} />
            <Info label="Team" value={record.team?.name ?? 'No team'} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Relationship summary</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ['Contacts', record._count?.contacts ?? 0],
              ['Deals', record._count?.deals ?? 0],
              ['Leads', record._count?.leads ?? 0],
              ['Activities', record._count?.activities ?? 0],
              ['Notes', record._count?.notes ?? 0],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg bg-muted/50 p-3 text-center">
                <p className="text-xl font-semibold tabular-nums">{String(value)}</p>
                <p className="text-[11px] text-muted-foreground">{String(label)}</p>
              </div>
            ))}
          </CardContent>
          {record.tags.length > 0 && (
            <CardContent className="flex flex-wrap gap-2 pt-0">
              {record.tags.map((tag) => (
                <Badge key={tag.id} variant="outline">{tag.name}</Badge>
              ))}
            </CardContent>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex gap-1 border-b border-border px-4 pt-3">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                tab === item.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {item.label}
              {item.count !== undefined && <span className="ml-1.5 text-xs tabular-nums">({item.count})</span>}
            </button>
          ))}
        </div>
        <CardContent className="min-h-[220px] py-5">
          {tab === 'contacts' ? (
            !hasPermission('contacts:read') ? (
              <EmptyState message="You do not have permission to view contacts." />
            ) : record.contacts?.length ? (
              <ul className="space-y-3">
                {record.contacts.map((contact) => (
                  <li key={contact.id} className="flex items-center gap-3 rounded-lg border border-border/60 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {contact.firstName} {contact.lastName ?? ''}
                        {contact.isPrimary && <Badge className="ml-2">Primary</Badge>}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {contact.email || contact.phone || contact.jobTitle || 'No details'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="No contacts linked to this customer yet." />
            )
          ) : tab === 'deals' ? (
            !hasPermission('deals:read') ? (
              <EmptyState message="You do not have permission to view deals." />
            ) : deals.isError ? (
              <ErrorState message={toMessage(deals.error)} onRetry={() => void deals.refetch()} />
            ) : deals.data?.data.length ? (
              <ul className="space-y-2">
                {deals.data.data.map((deal) => (
                  <li key={deal.id} className="flex items-center justify-between rounded-lg border border-border/60 p-3 text-sm">
                    <span className="truncate font-medium">{deal.name}</span>
                    <span className="ml-3 shrink-0 tabular-nums">{formatCurrency(deal.value, deal.currency)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="No deals linked to this customer." />
            )
          ) : tab === 'timeline' ? (
            !hasPermission('activities:read') ? (
              <EmptyState message="You do not have permission to view the timeline." />
            ) : history.isError ? (
              <ErrorState message={toMessage(history.error)} onRetry={() => void history.refetch()} />
            ) : history.data?.data.length ? (
              <ul className="space-y-3">
                {history.data.data.map((item, index) => (
                  <li key={`${item.at}-${index}`} className="flex gap-3 border-b border-border/50 pb-3 last:border-0">
                    <Badge variant="secondary" className="h-fit capitalize">{item.kind}</Badge>
                    <div className="min-w-0">
                      <p className="truncate text-sm">
                        {String(item.data.subject ?? item.data.content ?? item.data.body ?? item.kind)}
                      </p>
                      <p className="text-xs text-muted-foreground">{formatDate(item.at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="No communication history recorded for this customer." />
            )
          ) : !hasPermission('notes:read') ? (
            <EmptyState message="You do not have permission to view notes." />
          ) : notes.isError ? (
            <ErrorState message={toMessage(notes.error)} onRetry={() => void notes.refetch()} />
          ) : notes.data?.data.length ? (
            <ul className="space-y-2">
              {notes.data.data.map((note) => (
                <li key={note.id} className="rounded-lg border border-border/60 p-3 text-sm">
                  <p>{note.content}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{formatDate(note.createdAt)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message="No internal notes for this customer." />
          )}
        </CardContent>
      </Card>

      {hasPermission('ai:write') && <AiInsightsPanel entityType="customer" entityId={record.id} />}

      <CustomerFormDialog
        open={editing}
        onOpenChange={setEditing}
        customer={record}
        tags={tags.data?.data ?? []}
        users={users.data?.data ?? []}
        teams={teams.data?.data ?? []}
        onSaved={refresh}
      />
      <ContactFormDialog
        open={contactDialog}
        onOpenChange={setContactDialog}
        defaultCustomerId={record.id}
        customers={[{ value: record.id, label: record.companyName || record.firstName }]}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete customer?"
        description="This removes the customer and its associated contacts, tasks, activities and notes. This cannot be undone."
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

function Info({
  icon: Icon,
  label,
  value,
}: {
  icon?: typeof Building2;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2">
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-sm">{value}</p>
      </div>
    </div>
  );
}
