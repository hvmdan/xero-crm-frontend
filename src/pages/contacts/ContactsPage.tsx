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
import { ContactFormDialog } from './ContactFormDialog';
import { contactsApi, customersApi, type Contact } from '@/lib/api/customers';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

export function ContactsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('contacts:write');
  const canDelete = hasPermission('contacts:delete');

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [editing, setEditing] = useState<Contact | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query = {
    page,
    limit,
    sortOrder,
    search: debouncedSearch || undefined,
    customerId: customerId || undefined,
  };
  const key = JSON.stringify(query);

  const list = useQuery({
    queryKey: ['contacts', key],
    queryFn: () => contactsApi.listContacts(query),
  });
  const customerOptions = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => customersApi.list({ limit: 100 }),
    enabled: formOpen || Boolean(customerId),
  });

  const customers = (customerOptions.data?.data ?? []).map((customer) => ({
    value: customer.id,
    label: customer.companyName || `${customer.firstName} ${customer.lastName ?? ''}`,
  }));

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['contacts'] });
    void queryClient.invalidateQueries({ queryKey: ['customers'] });
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await contactsApi.removeContact(deleting.id);
      toast.success('Contact deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Contact>[] = [
    {
      key: 'name',
      header: 'Contact',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium">
            {row.firstName} {row.lastName ?? ''}
            {row.isPrimary && <Badge className="ml-2">Primary</Badge>}
          </p>
          <p className="truncate text-xs text-muted-foreground">{row.jobTitle || '—'}</p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (row) =>
        row.customer ? (
          <span className="truncate text-muted-foreground">
            {row.customer.companyName || `${row.customer.firstName ?? ''} ${row.customer.lastName ?? ''}`}
          </span>
        ) : (
          '—'
        ),
    },
    { key: 'email', header: 'Email', render: (row) => row.email || <span className="text-muted-foreground">—</span> },
    { key: 'phone', header: 'Phone', render: (row) => row.phone || <span className="text-muted-foreground">—</span> },
    {
      key: 'createdAt',
      header: 'Added',
      render: (row) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(row.createdAt)}</span>,
    },
    ...(canWrite || canDelete
      ? [
          {
            key: 'actions',
            header: '',
            render: (row: Contact) => (
              <div className="flex justify-end gap-2" onClick={(event) => event.stopPropagation()}>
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
          <h2 className="text-2xl font-semibold tracking-tight">Contacts</h2>
          <p className="mt-1 text-sm text-muted-foreground">People associated with your customer accounts.</p>
        </div>
        {canWrite && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New contact
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search name or email…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="w-full sm:w-56">
            <SelectField
              value={customerId}
              onChange={(value) => {
                setCustomerId(value);
                setPage(1);
              }}
              options={customers}
              placeholder="All customers"
            />
          </div>
          <div className="w-full sm:w-40">
            <SelectField
              value={sortOrder}
              onChange={(value) => {
                setSortOrder(value as 'asc' | 'desc');
                setPage(1);
              }}
              options={[
                { value: 'desc', label: 'Newest first' },
                { value: 'asc', label: 'Oldest first' },
              ]}
              placeholder="Sort order"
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
        ) : (
          <DataTable
            columns={columns}
            rows={list.data?.data ?? []}
            rowKey={(row) => row.id}
            loading={list.isPending}
            emptyMessage="No contacts found. Add a contact to a customer to get started."
            page={page}
            limit={limit}
            total={list.data?.meta?.total ?? 0}
            onPageChange={setPage}
            onRowClick={(row) => navigate(`/contacts/${row.id}`)}
          />
        )}
      </Card>

      <ContactFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        contact={editing}
        defaultCustomerId={editing?.customerId || customerId || undefined}
        customers={customers}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete contact?"
        description={`${deleting?.firstName} ${deleting?.lastName ?? ''} will be permanently removed. This cannot be undone.`}
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
