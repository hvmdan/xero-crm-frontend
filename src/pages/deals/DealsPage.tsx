import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Columns3, Plus, Search, Trophy, XCircle } from 'lucide-react';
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
import { DealFormDialog } from './DealFormDialog';
import { CloseDealDialog } from './CloseDealDialog';
import { dealsApi, pipelinesApi, DEAL_STATUSES, type Deal, type DealListQuery } from '@/lib/api/sales';
import { associationsApi } from '@/lib/api/associations';
import { customersApi } from '@/lib/api/customers';
import { leadsApi } from '@/lib/api/leads';
import { toMessage } from '@/lib/api/client';
import { formatCurrency, formatSource } from '@/lib/dashboard';
import { cn, formatDate } from '@/lib/utils';

const COLUMN_LABELS = {
  customer: 'Customer',
  pipeline: 'Pipeline',
  stage: 'Stage',
  status: 'Status',
  value: 'Value',
  owner: 'Owner',
  expectedCloseDate: 'Close date',
  createdAt: 'Created',
} as const;
type OptionalColumn = keyof typeof COLUMN_LABELS;

export function DealsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('deals:write');
  const canDelete = hasPermission('deals:delete');

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pipelineId, setPipelineId] = useState('');
  const [stageId, setStageId] = useState('');
  const [status, setStatus] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [visible, setVisible] = useState<Record<OptionalColumn, boolean>>({
    customer: true,
    pipeline: true,
    stage: true,
    status: true,
    value: true,
    owner: true,
    expectedCloseDate: true,
    createdAt: false,
  });
  const [editing, setEditing] = useState<Deal | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const [closing, setClosing] = useState<{ deal: Deal; won: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query: DealListQuery = {
    page,
    limit,
    sortBy,
    sortOrder,
    search: debouncedSearch || undefined,
    pipelineId: pipelineId || undefined,
    stageId: stageId || undefined,
    status: (status || undefined) as DealListQuery['status'],
    ownerId: ownerId || undefined,
    customerId: customerId || undefined,
  };
  const key = JSON.stringify(query);

  const list = useQuery({ queryKey: ['deals', key], queryFn: () => dealsApi.list(query) });
  const pipelines = useQuery({ queryKey: ['pipelines', 'options'], queryFn: () => pipelinesApi.list({ limit: 100 }) });
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => customersApi.list({ limit: 100 }),
    enabled: hasPermission('customers:read'),
  });
  const leads = useQuery({
    queryKey: ['leads', 'options'],
    queryFn: () => leadsApi.list({ limit: 100 }),
    enabled: formOpen && hasPermission('leads:read'),
  });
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

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['deals'] });
  const selectedPipeline = pipelines.data?.data.find((item) => item.id === pipelineId);
  const stageOptions = (selectedPipeline?.stages ?? pipelines.data?.data.flatMap((p) => p.stages) ?? []).map((stage) => ({
    value: stage.id,
    label: stage.name,
  }));

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await dealsApi.remove(deleting.id);
      toast.success('Deal deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Deal>[] = [
    {
      key: 'name',
      header: 'Deal',
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.name}</p>
          <p className="truncate text-xs text-muted-foreground">{row.stage?.name ?? '—'}</p>
        </div>
      ),
    },
    ...(visible.customer
      ? [
          {
            key: 'customer',
            header: COLUMN_LABELS.customer,
            render: (row: Deal) =>
              row.customer ? row.customer.companyName || `${row.customer.firstName} ${row.customer.lastName ?? ''}` : '—',
          },
        ]
      : []),
    ...(visible.pipeline
      ? [{ key: 'pipeline', header: COLUMN_LABELS.pipeline, render: (row: Deal) => row.pipeline?.name ?? '—' }]
      : []),
    ...(visible.stage
      ? [{ key: 'stage', header: COLUMN_LABELS.stage, render: (row: Deal) => row.stage?.name ?? '—' }]
      : []),
    ...(visible.status
      ? [
          {
            key: 'status',
            header: COLUMN_LABELS.status,
            sortable: true,
            render: (row: Deal) => (
              <Badge variant={row.status === 'WON' ? 'success' : row.status === 'LOST' ? 'destructive' : 'secondary'}>
                {row.status.toLowerCase()}
              </Badge>
            ),
          },
        ]
      : []),
    ...(visible.value
      ? [
          {
            key: 'value',
            header: COLUMN_LABELS.value,
            sortable: true,
            render: (row: Deal) => (
              <span className="font-medium tabular-nums">{formatCurrency(row.value, row.currency)}</span>
            ),
          },
        ]
      : []),
    ...(visible.owner
      ? [
          {
            key: 'owner',
            header: COLUMN_LABELS.owner,
            render: (row: Deal) => (row.owner ? `${row.owner.firstName} ${row.owner.lastName}` : '—'),
          },
        ]
      : []),
    ...(visible.expectedCloseDate
      ? [
          {
            key: 'expectedCloseDate',
            header: COLUMN_LABELS.expectedCloseDate,
            sortable: true,
            render: (row: Deal) =>
              row.expectedCloseDate ? (
                <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(row.expectedCloseDate)}</span>
              ) : (
                '—'
              ),
          },
        ]
      : []),
    ...(visible.createdAt
      ? [
          {
            key: 'createdAt',
            header: COLUMN_LABELS.createdAt,
            sortable: true,
            render: (row: Deal) => (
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
            render: (row: Deal) => (
              <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                {canWrite && row.status === 'OPEN' && (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-emerald-600"
                      onClick={() => setClosing({ deal: row, won: true })}
                    >
                      <Trophy className="h-3.5 w-3.5" /> Win
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => setClosing({ deal: row, won: false })}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Lose
                    </Button>
                  </>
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
          <h2 className="text-2xl font-semibold tracking-tight">Deals</h2>
          <p className="mt-1 text-sm text-muted-foreground">Track opportunities through your sales pipeline.</p>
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
              <Plus className="h-4 w-4" /> New deal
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
              placeholder="Search deals…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <SelectField
            value={pipelineId}
            onChange={(value) => {
              setPipelineId(value);
              setStageId('');
              setPage(1);
            }}
            options={(pipelines.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
            placeholder="All pipelines"
          />
          <SelectField
            value={stageId}
            onChange={(value) => {
              setStageId(value);
              setPage(1);
            }}
            options={stageOptions}
            placeholder="All stages"
          />
          <SelectField
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            options={DEAL_STATUSES.map((item) => ({ value: item, label: formatSource(item) }))}
            placeholder="All statuses"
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
              value={customerId}
              onChange={(value) => {
                setCustomerId(value);
                setPage(1);
              }}
              options={(customers.data?.data ?? []).map((customer) => ({
                value: customer.id,
                label: customer.companyName || `${customer.firstName} ${customer.lastName ?? ''}`,
              }))}
              placeholder="All customers"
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
            emptyMessage="No deals match your filters. Create a deal to start your pipeline."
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
            onRowClick={(row) => navigate(`/deals/${row.id}`)}
          />
        )}
      </Card>

      <DealFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        deal={editing}
        pipelines={pipelines.data?.data ?? []}
        customers={(customers.data?.data ?? []).map((customer) => ({
          value: customer.id,
          label: customer.companyName || `${customer.firstName} ${customer.lastName ?? ''}`,
        }))}
        leads={(leads.data?.data ?? []).map((lead) => ({
          value: lead.id,
          label: `${lead.firstName} ${lead.lastName ?? ''}${lead.company ? ` · ${lead.company}` : ''}`,
        }))}
        users={users.data?.data ?? []}
        teams={teams.data?.data ?? []}
        tags={tags.data?.data ?? []}
        onSaved={refresh}
      />
      {closing && (
        <CloseDealDialog
          open
          onOpenChange={(open) => !open && setClosing(null)}
          deal={closing.deal}
          won={closing.won}
          onClosed={refresh}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete deal?"
        description={`${deleting?.name} will be permanently removed. This cannot be undone.`}
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
