import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  Mail,
  Phone,
  Pencil,
  RefreshCw,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormField } from '@/components/common/FormField';
import { LeadFormDialog } from './LeadFormDialog';
import { ConvertLeadDialog } from './ConvertLeadDialog';
import { ScoreBadge } from './LeadsPage';
import { AiInsightsPanel } from '@/components/ai/AiInsightsPanel';
import { leadsApi, type ConvertResult, type Lead } from '@/lib/api/leads';
import { associationsApi } from '@/lib/api/associations';
import { customersApi } from '@/lib/api/customers';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { cn, formatDate } from '@/lib/utils';

type Tab = 'overview' | 'scores' | 'activities' | 'notes' | 'tasks';

export function LeadDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [editing, setEditing] = useState(false);
  const [converting, setConverting] = useState(params.get('convert') === '1');
  const [disqualifying, setDisqualifying] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const lead = useQuery({
    queryKey: ['leads', id],
    queryFn: () => leadsApi.get(id),
    enabled: Boolean(id),
  });
  const scores = useQuery({
    queryKey: ['leads', id, 'scores'],
    queryFn: () => leadsApi.scores(id),
    enabled: Boolean(id) && hasPermission('leads:read'),
  });
  const activities = useQuery({
    queryKey: ['leads', id, 'activities'],
    queryFn: () => associationsApi.activitiesForLead(id),
    enabled: Boolean(id) && hasPermission('activities:read'),
  });
  const notes = useQuery({
    queryKey: ['leads', id, 'notes'],
    queryFn: () => associationsApi.notesForLead(id),
    enabled: Boolean(id) && hasPermission('notes:read'),
  });
  const tasks = useQuery({
    queryKey: ['leads', id, 'tasks'],
    queryFn: () => associationsApi.tasksForLead(id),
    enabled: Boolean(id) && hasPermission('tasks:read'),
  });
  const pipelines = useQuery({
    queryKey: ['pipelines', 'options'],
    queryFn: () => associationsApi.pipelines(),
    enabled: converting && hasPermission('pipelines:read'),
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
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => customersApi.list({ limit: 100 }),
    enabled: editing && hasPermission('customers:read'),
  });

  const record = lead.data?.data;
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['leads', id] });
    void queryClient.invalidateQueries({ queryKey: ['leads'] });
  };

  const runAction = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!record) return;
    setBusy(true);
    try {
      await leadsApi.remove(record.id);
      toast.success('Lead deleted.');
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      navigate('/leads', { replace: true });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleConverted = (result: ConvertResult) => {
    refresh();
    navigate(`/customers/${result.customerId}`);
  };

  if (lead.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }
  if (lead.isError || !record) {
    return (
      <ErrorState
        message={lead.error ? toMessage(lead.error) : 'Lead not found.'}
        onRetry={() => void lead.refetch()}
      />
    );
  }

  const tabs: Array<{ key: Tab; label: string; count?: number }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'scores', label: 'Score history', count: scores.data?.data.length },
    { key: 'activities', label: 'Activities', count: record._count?.activities },
    { key: 'notes', label: 'Notes', count: record._count?.notes },
    { key: 'tasks', label: 'Tasks' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/leads')} aria-label="Back to leads">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">
                {record.firstName} {record.lastName ?? ''}
              </h2>
              <Badge variant={record.status === 'WON' ? 'success' : record.status === 'DISQUALIFIED' || record.status === 'LOST' ? 'destructive' : 'secondary'}>
                {formatSource(record.status)}
              </Badge>
              <ScoreBadge score={record.score} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {record.company || 'No company'} · {formatSource(record.source)} · Added {formatDate(record.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission('leads:write') && (
            <>
              {!record.convertedAt && (
                <>
                  {record.status !== 'QUALIFIED' && (
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => void runAction(() => leadsApi.qualify(record.id), 'Lead qualified.')}
                    >
                      <UserCheck className="h-4 w-4" /> Qualify
                    </Button>
                  )}
                  {record.status !== 'DISQUALIFIED' && (
                    <Button variant="outline" disabled={busy} onClick={() => setDisqualifying(true)}>
                      <UserX className="h-4 w-4" /> Disqualify
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => void runAction(() => leadsApi.rescore(record.id), 'Score recalculated.')}
                  >
                    <RefreshCw className="h-4 w-4" /> Rescore
                  </Button>
                  <Button onClick={() => setConverting(true)}>
                    <Sparkles className="h-4 w-4" /> Convert
                  </Button>
                </>
              )}
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
            </>
          )}
          {hasPermission('leads:delete') && (
            <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          )}
        </div>
      </div>

      {record.convertedAt && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm">
          <Badge variant="success">Converted</Badge>
          <span className="text-muted-foreground">
            Converted on {formatDate(record.convertedAt)}. A customer record was created for this lead.
          </span>
          {record.convertedCustomerId && (
            <Button variant="link" className="h-auto p-0" onClick={() => navigate(`/customers/${record.convertedCustomerId}`)}>
              View customer →
            </Button>
          )}
        </div>
      )}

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
              <Info icon={Mail} label="Email" value={record.email || '—'} />
              <Info icon={Phone} label="Phone" value={record.phone || '—'} />
              <Info icon={Building2} label="Company" value={record.company || '—'} />
              <Info label="Job title" value={record.jobTitle || '—'} />
              <Info label="Owner" value={record.owner ? `${record.owner.firstName} ${record.owner.lastName}` : '—'} />
              <Info label="Team" value={record.team?.name ?? '—'} />
              <Info
                label="Existing customer"
                value={record.customer ? record.customer.companyName || `${record.customer.firstName} ${record.customer.lastName ?? ''}` : '—'}
              />
              <Info
                label="Qualified at"
                value={record.qualifiedAt ? formatDate(record.qualifiedAt) : '—'}
              />
              <Info
                label="Disqualified reason"
                value={record.disqualifiedReason || '—'}
              />
            </div>
          ) : tab === 'scores' ? (
            scores.isError ? (
              <ErrorState message={toMessage(scores.error)} onRetry={() => void scores.refetch()} />
            ) : scores.data?.data.length ? (
              <ul className="space-y-3">
                {scores.data.data.map((score) => (
                  <li key={score.id} className="rounded-lg border border-border/60 p-3">
                    <div className="flex items-center justify-between">
                      <ScoreBadge score={score.score} />
                      <span className="text-xs text-muted-foreground">{formatDate(score.createdAt)}</span>
                    </div>
                    {Array.isArray(score.reasons) && score.reasons.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {score.reasons.map((reason, index) => (
                          <li key={index} className="rounded-full bg-muted px-2 py-1 text-[11px] text-muted-foreground">
                            {reason}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 text-[11px] text-muted-foreground">Model: {score.modelVersion}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState message="No score snapshots recorded for this lead." />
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
              <EmptyState message="No activities linked to this lead." />
            )
          ) : tab === 'notes' ? (
            !hasPermission('notes:read') ? (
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
              <EmptyState message="No notes linked to this lead." />
            )
          ) : !hasPermission('tasks:read') ? (
            <EmptyState message="You do not have permission to view tasks." />
          ) : tasks.isError ? (
            <ErrorState message={toMessage(tasks.error)} onRetry={() => void tasks.refetch()} />
          ) : tasks.data?.data.length ? (
            <ul className="space-y-2">
              {tasks.data.data.map((task) => (
                <li key={task.id} className="flex justify-between rounded-lg border border-border/60 p-3 text-sm">
                  <span>{task.title}</span>
                  <Badge variant="secondary">{formatSource(task.status)}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message="No tasks linked to this lead." />
          )}
        </CardContent>
      </Card>

      {hasPermission('ai:write') && <AiInsightsPanel entityType="lead" entityId={record.id} />}

      <LeadFormDialog
        open={editing}
        onOpenChange={setEditing}
        lead={record}
        users={users.data?.data ?? []}
        teams={teams.data?.data ?? []}
        tags={tags.data?.data ?? []}
        customers={(customers.data?.data ?? []).map((customer) => ({
          value: customer.id,
          label: customer.companyName || `${customer.firstName} ${customer.lastName ?? ''}`,
        }))}
        onSaved={refresh}
      />

      {!record.convertedAt && (
        <ConvertLeadDialog
          open={converting}
          onOpenChange={setConverting}
          lead={record as Lead}
          pipelines={pipelines.data?.data ?? []}
          onConverted={handleConverted}
        />
      )}

      <Dialog open={disqualifying} onOpenChange={setDisqualifying}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Disqualify lead</DialogTitle>
            <DialogDescription>Provide a reason stored with the lead record.</DialogDescription>
          </DialogHeader>
          <FormField label="Reason">
            <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Not a fit" />
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDisqualifying(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!reason.trim() || busy}
              onClick={() => {
                void runAction(() => leadsApi.disqualify(record.id, reason.trim()), 'Lead disqualified.');
                setDisqualifying(false);
                setReason('');
              }}
            >
              Disqualify
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete lead?"
        description={`${record.firstName} ${record.lastName ?? ''} will be permanently removed. This cannot be undone.`}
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
  icon?: typeof Mail;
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
