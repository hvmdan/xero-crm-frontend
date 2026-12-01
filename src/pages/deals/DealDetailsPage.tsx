import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Pencil,
  Target,
  Trash2,
  Trophy,
  UserRound,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { AiInsightsPanel } from '@/components/ai/AiInsightsPanel';
import { DealFormDialog } from './DealFormDialog';
import { CloseDealDialog } from './CloseDealDialog';
import { dealsApi, pipelinesApi, type Deal } from '@/lib/api/sales';
import { associationsApi } from '@/lib/api/associations';
import { customersApi } from '@/lib/api/customers';
import { leadsApi } from '@/lib/api/leads';
import { toMessage } from '@/lib/api/client';
import { formatCurrency, formatSource } from '@/lib/dashboard';
import { cn, formatDate } from '@/lib/utils';

type Tab = 'overview' | 'history' | 'activities' | 'notes';

export function DealDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [editing, setEditing] = useState(false);
  const [closing, setClosing] = useState<{ won: boolean } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const deal = useQuery({
    queryKey: ['deals', id],
    queryFn: () => dealsApi.get(id),
    enabled: Boolean(id),
  });
  const activities = useQuery({
    queryKey: ['deals', id, 'activities'],
    queryFn: () => associationsApi.activitiesForDeal(id),
    enabled: Boolean(id) && hasPermission('activities:read'),
  });
  const notes = useQuery({
    queryKey: ['deals', id, 'notes'],
    queryFn: () => associationsApi.notesForDeal(id),
    enabled: Boolean(id) && hasPermission('notes:read'),
  });
  const pipelines = useQuery({
    queryKey: ['pipelines', 'options'],
    queryFn: () => pipelinesApi.list({ limit: 100 }),
    enabled: editing && hasPermission('pipelines:read'),
  });
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => customersApi.list({ limit: 100 }),
    enabled: editing && hasPermission('customers:read'),
  });
  const leads = useQuery({
    queryKey: ['leads', 'options'],
    queryFn: () => leadsApi.list({ limit: 100 }),
    enabled: editing && hasPermission('leads:read'),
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
  const tags = useQuery({
    queryKey: ['tags', 'options'],
    queryFn: () => associationsApi.tags(),
    enabled: editing && hasPermission('settings:read'),
  });

  const record = deal.data?.data;
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['deals', id] });
    void queryClient.invalidateQueries({ queryKey: ['deals'] });
  };

  const handleDelete = async () => {
    if (!record) return;
    setBusy(true);
    try {
      await dealsApi.remove(record.id);
      toast.success('Deal deleted.');
      void queryClient.invalidateQueries({ queryKey: ['deals'] });
      navigate('/deals', { replace: true });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (deal.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-48 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }
  if (deal.isError || !record) {
    return (
      <ErrorState
        message={deal.error ? toMessage(deal.error) : 'Deal not found.'}
        onRetry={() => void deal.refetch()}
      />
    );
  }

  const tabs: Array<{ key: Tab; label: string; count?: number }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'history', label: 'Stage history', count: record.history?.length },
    { key: 'activities', label: 'Activities', count: record._count?.activities },
    { key: 'notes', label: 'Notes', count: record._count?.notes },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/deals')} aria-label="Back to deals">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">{record.name}</h2>
              <Badge variant={record.status === 'WON' ? 'success' : record.status === 'LOST' ? 'destructive' : 'secondary'}>
                {record.status.toLowerCase()}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {record.pipeline?.name ?? 'Pipeline'} · {record.stage?.name ?? 'Stage'} · {formatCurrency(record.value, record.currency)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission('deals:write') && record.status === 'OPEN' && (
            <>
              <Button variant="outline" onClick={() => setClosing({ won: true })}>
                <Trophy className="h-4 w-4 text-emerald-500" /> Mark won
              </Button>
              <Button variant="outline" onClick={() => setClosing({ won: false })}>
                <XCircle className="h-4 w-4 text-destructive" /> Mark lost
              </Button>
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
            </>
          )}
          {hasPermission('deals:delete') && (
            <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex gap-1 overflow-x-auto border-b border-border px-4 pt-3 scrollbar-thin">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors',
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
          {tab === 'overview' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Info icon={Building2} label="Customer" value={record.customer ? record.customer.companyName || `${record.customer.firstName} ${record.customer.lastName ?? ''}` : '—'} />
              <Info icon={Target} label="Lead" value={record.lead ? `${record.lead.firstName} ${record.lead.lastName ?? ''}` : '—'} />
              <Info icon={UserRound} label="Owner" value={record.owner ? `${record.owner.firstName} ${record.owner.lastName}` : '—'} />
              <Info label="Team" value={record.team?.name ?? '—'} />
              <Info label="Probability" value={`${record.probability}%`} />
              <Info label="Value" value={formatCurrency(record.value, record.currency)} />
              <Info icon={CalendarDays} label="Expected close" value={record.expectedCloseDate ? formatDate(record.expectedCloseDate) : '—'} />
              <Info label="Actual close" value={record.actualCloseDate ? formatDate(record.actualCloseDate) : '—'} />
              <Info label="Stage type" value={record.stage?.isClosed ? (record.stage.isWon ? 'Closed won' : 'Closed lost') : 'Open'} />
              {record.customer?.id && (
                <Button
                  variant="link"
                  className="h-auto p-0"
                  onClick={() => navigate(`/customers/${record.customer?.id}`)}
                >
                  View customer →
                </Button>
              )}
              {record.lead?.id && (
                <Button variant="link" className="h-auto p-0" onClick={() => navigate(`/leads/${record.lead?.id}`)}>
                  View lead →
                </Button>
              )}
            </div>
          ) : tab === 'history' ? (
            record.history?.length ? (
              <ul className="space-y-3">
                {record.history.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2 text-sm last:border-0">
                    <span className="text-muted-foreground">{item.note || 'Stage change'}</span>
                    <span className="flex items-center gap-3 text-xs">
                      {item.fromValue !== null && item.fromValue !== undefined && (
                        <span>{formatCurrency(item.fromValue, record.currency)} → {formatCurrency(item.toValue ?? 0, record.currency)}</span>
                      )}
                      <span>{formatDate(item.createdAt)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="No stage history recorded for this deal." />
            )
          ) : tab === 'activities' ? (
            !hasPermission('activities:read') ? (
              <EmptyState message="You do not have permission to view activities." />
            ) : activities.isError ? (
              <ErrorState message={toMessage(activities.error)} onRetry={() => void activities.refetch()} />
            ) : activities.data?.data.length ? (
              <ul className="space-y-3">
                {activities.data.data.map((item) => (
                  <li key={item.id} className="border-b border-border/50 pb-2 last:border-0">
                    <p className="text-sm font-medium">{item.subject || formatSource(item.type)}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(item.occurredAt)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="No activities linked to this deal." />
            )
          ) : !hasPermission('notes:read') ? (
            <EmptyState message="You do not have permission to view notes." />
          ) : notes.isError ? (
            <ErrorState message={toMessage(notes.error)} onRetry={() => void notes.refetch()} />
          ) : notes.data?.data.length ? (
            <ul className="space-y-2">
              {notes.data.data.map((note) => (
                <li key={note.id} className="rounded-lg border border-border/60 p-3 text-sm">
                  {note.content}
                  <p className="mt-1 text-xs text-muted-foreground">{formatDate(note.createdAt)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message="No notes linked to this deal." />
          )}
        </CardContent>
      </Card>

      {hasPermission('ai:write') && <AiInsightsPanel entityType="deal" entityId={record.id} />}

      <DealFormDialog
        open={editing}
        onOpenChange={setEditing}
        deal={record as Deal}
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
      {closing && record.status === 'OPEN' && (
        <CloseDealDialog
          open
          onOpenChange={(open) => !open && setClosing(null)}
          deal={record as Deal}
          won={closing.won}
          onClosed={refresh}
        />
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete deal?"
        description={`${record.name} will be permanently removed. This cannot be undone.`}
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
