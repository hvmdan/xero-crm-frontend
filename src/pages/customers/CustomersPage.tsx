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
import { CustomerFormDialog } from './CustomerFormDialog';
import {
  customersApi,
  type Customer,
  type CustomerListQuery,
  type CustomerStatus,
  type CustomerType,
} from '@/lib/api/customers';
import { associationsApi } from '@/lib/api/associations';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

export function CustomersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('customers:write');
  const canDelete = hasPermission('customers:delete');

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<CustomerStatus | ''>('');
  const [type, setType] = useState<CustomerType | ''>('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [editing, setEditing] = useState<Customer | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query: CustomerListQuery = {
    page,
    limit,
    sortBy,
    sortOrder,
    search: debouncedSearch || undefined,
    status: status || undefined,
    type: type || undefined,
  };
  const key = JSON.stringify(query);

  const list = useQuery({
    queryKey: ['customers', key],
    queryFn: () => customersApi.list(query),
  });
  const tags = useQuery({
    queryKey: ['tags', 'options'],
    queryFn: () => associationsApi.tags(),
    enabled: formOpen && hasPermission('settings:read'),
  });
  const users = useQuery({
    queryKey: ['users', 'options'],
    queryFn: () => associationsApi.users(),
    enabled: formOpen && hasPermission('users:read'),
  });
  const teams = useQuery({
    queryKey: ['teams', 'options'],
    queryFn: () => associationsApi.teams(),
    enabled: formOpen && hasPermission('teams:read'),
  });

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['customers'] });

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await customersApi.remove(deleting.id);
      toast.success('Customer deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Customer>[] = [
    {
      key: 'name',
      header: 'Customer',
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.companyName || `${row.firstName} ${row.lastName ?? ''}`}</p>
          <p className="truncate text-xs text-muted-foreground">{row.email || row.phone || 'No contact details'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => (
        <Badge
          variant={row.status === 'ACTIVE' ? 'success' : row.status === 'ARCHIVED' ? 'secondary' : 'warning'}
        >
          {row.status.toLowerCase()}
        </Badge>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => <span className="text-muted-foreground">{row.type.toLowerCase()}</span>,
    },
    {
      key: 'contacts',
      header: 'Contacts',
      render: (row) => <span className="tabular-nums">{row._count?.contacts ?? 0}</span>,
    },
    {
      key: 'deals',
      header: 'Deals',
      render: (row) => <span className="tabular-nums">{row._count?.deals ?? 0}</span>,
    },
    {
      key: 'owner',
      header: 'Owner',
      render: (row) =>
        row.owner ? `${row.owner.firstName} ${row.owner.lastName}` : <span className="text-muted-foreground">—</span>,
    },
    {
      key: 'createdAt',
      header: 'Created',
      sortable: true,
      render: (row) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(row.createdAt)}</span>,
    },
    ...(canWrite || canDelete
      ? [
          {
            key: 'actions',
            header: '',
            render: (row: Customer) => (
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
          <h2 className="text-2xl font-semibold tracking-tight">Customers</h2>
          <p className="mt-1 text-sm text-muted-foreground">Manage companies and individual accounts.</p>
        </div>
        {canWrite && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New customer
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search name, company, email or phone…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="w-full sm:w-40">
            <SelectField
              value={status}
              onChange={(value) => {
                setStatus(value as CustomerStatus | '');
                setPage(1);
              }}
              options={[
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
              placeholder="All statuses"
            />
          </div>
          <div className="w-full sm:w-40">
            <SelectField
              value={type}
              onChange={(value) => {
                setType(value as CustomerType | '');
                setPage(1);
              }}
              options={[
                { value: 'COMPANY', label: 'Company' },
                { value: 'INDIVIDUAL', label: 'Individual' },
              ]}
              placeholder="All types"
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
            emptyMessage="No customers match your filters. Create one to get started."
            page={page}
            limit={limit}
            total={list.data?.meta?.total ?? 0}
            onPageChange={setPage}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key) => {
              if (key === 'name') key = 'companyName';
              if (sortBy === key) setSortOrder((current) => (current === 'asc' ? 'desc' : 'asc'));
              else {
                setSortBy(key);
                setSortOrder('asc');
              }
            }}
            onRowClick={(row) => navigate(`/customers/${row.id}`)}
          />
        )}
      </Card>

      <CustomerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        customer={editing}
        tags={tags.data?.data ?? []}
        users={users.data?.data ?? []}
        teams={teams.data?.data ?? []}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete customer?"
        description={`${deleting?.companyName || deleting?.firstName || 'This customer'} and its associated contacts, tasks, activities and notes will be removed. This cannot be undone.`}
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
