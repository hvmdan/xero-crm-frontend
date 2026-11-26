import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SelectField } from '@/components/common/FormField';
import { DataTable, type Column } from '@/components/common/DataTable';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ActivityFormDialog } from './ActivityFormDialog';
import { activitiesApi, ACTIVITY_TYPES, type Activity, type ActivityListQuery } from '@/lib/api/work';
import { optionsApi, type Option } from '@/lib/api/options';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { formatDate } from '@/lib/utils';

export function ActivitiesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('activities:write');
  const canDelete = hasPermission('activities:delete');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [type, setType] = useState('');
  const [relatedType, setRelatedType] = useState<'customer' | 'contact' | 'lead' | 'deal' | ''>('');
  const [relatedId, setRelatedId] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [view, setView] = useState<'table' | 'timeline'>('table');
  const [editing, setEditing] = useState<Activity | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [viewing, setViewing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query: ActivityListQuery = {
    page,
    limit,
    sortOrder,
    search: debouncedSearch || undefined,
    type: (type || undefined) as ActivityListQuery['type'],
    customerId: relatedType === 'customer' ? relatedId || undefined : undefined,
    contactId: relatedType === 'contact' ? relatedId || undefined : undefined,
    leadId: relatedType === 'lead' ? relatedId || undefined : undefined,
    dealId: relatedType === 'deal' ? relatedId || undefined : undefined,
  };
  const key = JSON.stringify(query);

  const list = useQuery({ queryKey: ['activities', key], queryFn: () => activitiesApi.list(query) });
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => optionsApi.customers(),
    enabled: hasPermission('customers:read'),
  });
  const contacts = useQuery({
    queryKey: ['contacts', 'options'],
    queryFn: () => optionsApi.contacts(),
    enabled: hasPermission('contacts:read'),
  });
  const leads = useQuery({
    queryKey: ['leads', 'options'],
    queryFn: () => optionsApi.leads(),
    enabled: hasPermission('leads:read'),
  });
  const deals = useQuery({
    queryKey: ['deals', 'options'],
    queryFn: () => optionsApi.deals(),
    enabled: hasPermission('deals:read'),
  });

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['activities'] });
  const relatedOptions =
    relatedType === 'customer'
      ? (customers.data?.data ?? []).map((item) => ({
          value: item.id,
          label: item.companyName || `${item.firstName} ${item.lastName ?? ''}`,
        }))
      : relatedType === 'contact'
        ? (contacts.data?.data ?? []).map((item) => ({
            value: item.id,
            label: `${item.firstName} ${item.lastName ?? ''}`,
          }))
        : relatedType === 'lead'
          ? (leads.data?.data ?? []).map((item) => ({
              value: item.id,
              label: `${item.firstName} ${item.lastName ?? ''}${item.company ? ` · ${item.company}` : ''}`,
            }))
          : (deals.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }));

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await activitiesApi.remove(deleting.id);
      toast.success('Activity deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Activity>[] = [
    {
      key: 'subject',
      header: 'Activity',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.subject || formatSource(row.type)}</p>
          <p className="truncate text-xs text-muted-foreground">{row.body || '—'}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => <Badge variant="secondary">{formatSource(row.type)}</Badge>,
    },
    {
      key: 'occurredAt',
      header: 'Occurred',
      render: (row) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(row.occurredAt)}</span>,
    },
    {
      key: 'related',
      header: 'Related to',
      render: (row) => {
        const pairs: Array<[string, string | null | undefined, Option[]]> = [
          ['Customer', row.customerId, (customers.data?.data ?? []).map((item) => ({ value: item.id, label: item.companyName || `${item.firstName} ${item.lastName ?? ''}` }))],
          ['Contact', row.contactId, (contacts.data?.data ?? []).map((item) => ({ value: item.id, label: `${item.firstName} ${item.lastName ?? ''}` }))],
          ['Lead', row.leadId, (leads.data?.data ?? []).map((item) => ({ value: item.id, label: `${item.firstName} ${item.lastName ?? ''}` }))],
          ['Deal', row.dealId, (deals.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))],
        ];
        const found = pairs.find(([, id]) => Boolean(id));
        if (!found) return <span className="text-muted-foreground">—</span>;
        const label = found[2].find((option) => option.value === found[1])?.label ?? found[1];
        return <span className="truncate text-muted-foreground">{found[0]}: {label}</span>;
      },
    },
    ...(canWrite || canDelete
      ? [
          {
            key: 'actions',
            header: '',
            render: (row: Activity) => (
              <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                {canWrite && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(row);
                      setFormOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                )}
                {canDelete && (
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(row)}>
                    Delete
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Activities</h2>
          <p className="mt-1 text-sm text-muted-foreground">Calls, meetings and interactions across your CRM.</p>
        </div>
        <div className="flex gap-2">
          <div className="flex rounded-lg border border-border bg-card p-1">
            {(['table', 'timeline'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  view === mode ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
          {canWrite && (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Record activity
            </Button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search activity notes…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <SelectField
            value={type}
            onChange={(value) => {
              setType(value);
              setPage(1);
            }}
            options={ACTIVITY_TYPES.map((item) => ({ value: item, label: formatSource(item) }))}
            placeholder="All types"
          />
          <SelectField
            value={sortOrder}
            onChange={(value) => setSortOrder(value as 'asc' | 'desc')}
            options={[
              { value: 'desc', label: 'Newest first' },
              { value: 'asc', label: 'Oldest first' },
            ]}
            placeholder="Sort order"
          />
          <div className="grid grid-cols-2 gap-2 lg:col-span-2">
            <SelectField
              value={relatedType}
              onChange={(value) => {
                setRelatedType(value as typeof relatedType);
                setRelatedId('');
                setPage(1);
              }}
              options={[
                { value: 'customer', label: 'Customer' },
                { value: 'contact', label: 'Contact' },
                { value: 'lead', label: 'Lead' },
                { value: 'deal', label: 'Deal' },
              ]}
              placeholder="Any relation"
            />
            <SelectField
              value={relatedId}
              onChange={(value) => {
                setRelatedId(value);
                setPage(1);
              }}
              options={relatedOptions}
              placeholder={relatedType ? `Select ${relatedType}` : 'Choose relation first'}
            />
          </div>
        </div>

        {list.isError ? (
          <div className="p-6 text-center text-sm text-destructive">
            {toMessage(list.error)}
            <Button variant="outline" size="sm" className="ml-3" onClick={() => void list.refetch()}>
              Retry
            </Button>
          </div>
        ) : view === 'table' ? (
          <DataTable
            columns={columns}
            rows={list.data?.data ?? []}
            rowKey={(row) => row.id}
            loading={list.isPending}
            emptyMessage="No activities match your filters."
            page={page}
            limit={limit}
            total={list.data?.meta?.total ?? 0}
            onPageChange={setPage}
            onRowClick={(row) => setViewing(row)}
          />
        ) : list.isPending ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : (list.data?.data ?? []).length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">No activities match your filters.</div>
        ) : (
          <div className="space-y-0 p-5">
            {list.data?.data.map((item, index) => (
              <div key={item.id} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span className="mt-1 h-2.5 w-2.5 rounded-full bg-primary" />
                  {index < (list.data?.data.length ?? 0) - 1 && <span className="w-px flex-1 bg-border" />}
                </div>
                <button
                  type="button"
                  className="mb-5 flex-1 rounded-lg border border-border/60 p-3 text-left transition-colors hover:bg-accent"
                  onClick={() => setViewing(item)}
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{formatSource(item.type)}</Badge>
                    <span className="text-xs text-muted-foreground">{formatDate(item.occurredAt)}</span>
                  </div>
                  <p className="mt-2 text-sm font-medium">{item.subject || 'No subject'}</p>
                  {item.body && <p className="mt-1 text-xs text-muted-foreground">{item.body}</p>}
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ActivityFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        activity={editing}
        customers={(customers.data?.data ?? []).map((item) => ({
          value: item.id,
          label: item.companyName || `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        contacts={(contacts.data?.data ?? []).map((item) => ({
          value: item.id,
          label: `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        leads={(leads.data?.data ?? []).map((item) => ({
          value: item.id,
          label: `${item.firstName} ${item.lastName ?? ''}`,
        }))}
        deals={(deals.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        onSaved={refresh}
      />

      <Dialog open={Boolean(viewing)} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewing?.subject || 'Activity details'}</DialogTitle>
            <DialogDescription>
              {viewing ? `${formatSource(viewing.type)} · ${formatDate(viewing.occurredAt)}` : ''}
            </DialogDescription>
          </DialogHeader>
          <p className="whitespace-pre-wrap text-sm">{viewing?.body || 'No notes recorded.'}</p>
          <div className="flex flex-wrap gap-2">
            {viewing?.customerId && (
              <Button variant="outline" size="sm" onClick={() => navigate(`/customers/${viewing.customerId}`)}>
                Customer
              </Button>
            )}
            {viewing?.leadId && (
              <Button variant="outline" size="sm" onClick={() => navigate(`/leads/${viewing.leadId}`)}>
                Lead
              </Button>
            )}
            {viewing?.dealId && (
              <Button variant="outline" size="sm" onClick={() => navigate(`/deals/${viewing.dealId}`)}>
                Deal
              </Button>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewing(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete activity?"
        description="This activity will be permanently removed. This cannot be undone."
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
