import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Columns3, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SelectField } from '@/components/common/FormField';
import { DataTable, type Column } from '@/components/common/DataTable';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { LeadFormDialog } from './LeadFormDialog';
import { leadsApi, LEAD_SOURCES, LEAD_STATUSES, type Lead, type LeadListQuery } from '@/lib/api/leads';
import { associationsApi } from '@/lib/api/associations';
import { customersApi } from '@/lib/api/customers';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { cn, formatDate } from '@/lib/utils';

const COLUMN_LABELS = {
  company: 'Company',
  email: 'Email',
  phone: 'Phone',
  source: 'Source',
  status: 'Status',
  score: 'Score',
  owner: 'Owner',
  createdAt: 'Created',
} as const;

type OptionalColumn = keyof typeof COLUMN_LABELS;

export function LeadsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('leads:write');
  const canDelete = hasPermission('leads:delete');

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [minScore, setMinScore] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [visible, setVisible] = useState<Record<OptionalColumn, boolean>>({
    company: true,
    email: true,
    phone: false,
    source: true,
    status: true,
    score: true,
    owner: true,
    createdAt: true,
  });
  const [editing, setEditing] = useState<Lead | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Lead | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query: LeadListQuery = {
    page,
    limit,
    sortBy,
    sortOrder,
    search: debouncedSearch || undefined,
    status: (status || undefined) as LeadListQuery['status'],
    source: (source || undefined) as LeadListQuery['source'],
    ownerId: ownerId || undefined,
    minScore: minScore ? Number(minScore) : undefined,
  };
  const key = JSON.stringify(query);

  const list = useQuery({ queryKey: ['leads', key], queryFn: () => leadsApi.list(query) });
  const users = useQuery({
    queryKey: ['users', 'options'],
    queryFn: () => associationsApi.users(),
    enabled: hasPermission('users:read'),
  });
  const teams = useQuery({
    queryKey: ['teams', 'options'],
    queryFn: () => associationsApi.teams(),
    enabled: formOpen && hasPermission('teams:read'),
  });
  const tags = useQuery({
    queryKey: ['tags', 'options'],
    queryFn: () => associationsApi.tags(),
    enabled: formOpen && hasPermission('settings:read'),
  });
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => customersApi.list({ limit: 100 }),
    enabled: formOpen && hasPermission('customers:read'),
  });

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['leads'] });
  const customerOptions = (customers.data?.data ?? []).map((customer) => ({
    value: customer.id,
    label: customer.companyName || `${customer.firstName} ${customer.lastName ?? ''}`,
  }));

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await leadsApi.remove(deleting.id);
      toast.success('Lead deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Lead>[] = [
    {
      key: 'firstName',
      header: 'Lead',
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium">
            {row.firstName} {row.lastName ?? ''}
          </p>
          <p className="truncate text-xs text-muted-foreground">{row.jobTitle || '—'}</p>
        </div>
      ),
    },
    ...(visible.company
      ? [
          {
            key: 'company',
            header: COLUMN_LABELS.company,
            render: (row: Lead) => <span className="truncate">{row.company || '—'}</span>,
          },
        ]
      : []),
    ...(visible.email
      ? [{ key: 'email', header: COLUMN_LABELS.email, render: (row: Lead) => row.email || '—' }]
      : []),
    ...(visible.phone
      ? [{ key: 'phone', header: COLUMN_LABELS.phone, render: (row: Lead) => row.phone || '—' }]
      : []),
    ...(visible.source
      ? [
          {
            key: 'source',
            header: COLUMN_LABELS.source,
            render: (row: Lead) => <span className="text-muted-foreground">{formatSource(row.source)}</span>,
          },
        ]
      : []),
    ...(visible.status
      ? [
          {
            key: 'status',
            header: COLUMN_LABELS.status,
            sortable: true,
            render: (row: Lead) => (
              <Badge variant={row.status === 'WON' ? 'success' : row.status === 'DISQUALIFIED' || row.status === 'LOST' ? 'destructive' : 'secondary'}>
                {formatSource(row.status)}
              </Badge>
            ),
          },
        ]
      : []),
    ...(visible.score
      ? [
          {
            key: 'score',
            header: COLUMN_LABELS.score,
            sortable: true,
            render: (row: Lead) => <ScoreBadge score={row.score} />,
          },
        ]
      : []),
    ...(visible.owner
      ? [
          {
            key: 'owner',
            header: COLUMN_LABELS.owner,
            render: (row: Lead) =>
              row.owner ? `${row.owner.firstName} ${row.owner.lastName}` : <span className="text-muted-foreground">—</span>,
          },
        ]
      : []),
    ...(visible.createdAt
      ? [
          {
            key: 'createdAt',
            header: COLUMN_LABELS.createdAt,
            sortable: true,
            render: (row: Lead) => (
              <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(row.createdAt)}</span>
            ),
          },
        ]
      : []),
    ...(canWrite || canDelete
      ? [
          {
            key: 'actions',
            header: '',
            render: (row: Lead) => (
              <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                {canWrite && !row.convertedAt && (
                  <Button variant="ghost" size="sm" onClick={() => navigate(`/leads/${row.id}?convert=1`)}>
                    Convert
                  </Button>
                )}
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
          <h2 className="text-2xl font-semibold tracking-tight">Leads</h2>
          <p className="mt-1 text-sm text-muted-foreground">Track prospects from first contact through conversion.</p>
        </div>
        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Columns3 className="h-4 w-4" /> Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {(Object.keys(COLUMN_LABELS) as OptionalColumn[]).map((column) => (
                <DropdownMenuItem
                  key={column}
                  onSelect={(event) => {
                    event.preventDefault();
                    setVisible((current) => ({ ...current, [column]: !current[column] }));
                  }}
                >
                  <Check className={cn('h-3.5 w-3.5', visible[column] ? 'opacity-100' : 'opacity-0')} />
                  {COLUMN_LABELS[column]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {canWrite && (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New lead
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
              placeholder="Search name, company or email…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <SelectField
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={LEAD_STATUSES.map((item) => ({ value: item, label: formatSource(item) }))}
            placeholder="All statuses"
          />
          <SelectField
            value={source}
            onChange={(value) => {
              setSource(value);
              setPage(1);
            }}
            options={LEAD_SOURCES.map((item) => ({ value: item, label: formatSource(item) }))}
            placeholder="All sources"
          />
          <div className="grid grid-cols-2 gap-2 lg:col-span-2">
            <SelectField
              value={ownerId}
              onChange={(value) => {
                setOwnerId(value);
                setPage(1);
              }}
              options={(users.data?.data ?? []).map((user) => ({
                value: user.id,
                label: `${user.firstName} ${user.lastName}`,
              }))}
              placeholder="All owners"
            />
            <SelectField
              value={minScore}
              onChange={(value) => {
                setMinScore(value);
                setPage(1);
              }}
              options={[
                { value: '30', label: 'Score 30+' },
                { value: '50', label: 'Score 50+' },
                { value: '70', label: 'Score 70+' },
                { value: '90', label: 'Score 90+' },
              ]}
              placeholder="Any score"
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
            emptyMessage="No leads match your filters. Create a lead to get started."
            page={page}
            limit={limit}
            total={list.data?.meta?.total ?? 0}
            onPageChange={setPage}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key) => {
              if (sortBy === key) setSortOrder((current) => (current === 'asc' ? 'desc' : 'asc'));
              else {
                setSortBy(key);
                setSortOrder('asc');
              }
            }}
            onRowClick={(row) => navigate(`/leads/${row.id}`)}
          />
        )}
      </Card>

      <LeadFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        lead={editing}
        users={users.data?.data ?? []}
        teams={teams.data?.data ?? []}
        tags={tags.data?.data ?? []}
        customers={customerOptions}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete lead?"
        description={`${deleting?.firstName} ${deleting?.lastName ?? ''} will be permanently removed. This cannot be undone.`}
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

export function ScoreBadge({ score }: { score: number }) {
  return (
    <Badge
      variant={score >= 70 ? 'success' : score >= 40 ? 'warning' : 'secondary'}
      className="tabular-nums"
    >
      {score}
    </Badge>
  );
}
