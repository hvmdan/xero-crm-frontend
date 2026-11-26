import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarDays,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SelectField } from '@/components/common/FormField';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { StageFormDialog } from './StageFormDialog';
import { DealFormDialog } from '@/pages/deals/DealFormDialog';
import { pipelinesApi, dealsApi, type Deal, type Stage } from '@/lib/api/sales';
import { associationsApi } from '@/lib/api/associations';
import { customersApi } from '@/lib/api/customers';
import { leadsApi } from '@/lib/api/leads';
import { toMessage } from '@/lib/api/client';
import { formatCurrency, formatSource } from '@/lib/dashboard';
import { formatDate } from '@/lib/utils';

export function PipelineDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWritePipeline = hasPermission('pipelines:write');
  const canDeletePipeline = hasPermission('pipelines:delete');
  const canWriteDeal = hasPermission('deals:write');

  const [search, setSearch] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [boardDeals, setBoardDeals] = useState<Deal[]>([]);
  const [stageDialog, setStageDialog] = useState<{ open: boolean; stage?: Stage }>({ open: false });
  const [deletingStage, setDeletingStage] = useState<Stage | null>(null);
  const [dealDialog, setDealDialog] = useState(false);
  const [busyStage, setBusyStage] = useState<string | null>(null);

  const pipeline = useQuery({
    queryKey: ['pipelines', id],
    queryFn: () => pipelinesApi.get(id),
    enabled: Boolean(id),
  });
  const pipelines = useQuery({
    queryKey: ['pipelines', 'options'],
    queryFn: () => pipelinesApi.list({ limit: 100 }),
  });
  const deals = useQuery({
    queryKey: ['deals', 'board', id, search, ownerId],
    queryFn: () =>
      dealsApi.list({
        pipelineId: id,
        limit: 100,
        search: search || undefined,
        ownerId: ownerId || undefined,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      }),
    enabled: Boolean(id) && hasPermission('deals:read'),
  });
  const users = useQuery({
    queryKey: ['users', 'options'],
    queryFn: () => associationsApi.users(),
    enabled: (Boolean(ownerId) || dealDialog || stageDialog.open) && hasPermission('users:read'),
  });
  const customers = useQuery({
    queryKey: ['customers', 'options'],
    queryFn: () => customersApi.list({ limit: 100 }),
    enabled: dealDialog && hasPermission('customers:read'),
  });
  const leads = useQuery({
    queryKey: ['leads', 'options'],
    queryFn: () => leadsApi.list({ limit: 100 }),
    enabled: dealDialog && hasPermission('leads:read'),
  });
  const teams = useQuery({
    queryKey: ['teams', 'options'],
    queryFn: () => associationsApi.teams(),
    enabled: dealDialog && hasPermission('teams:read'),
  });
  const tags = useQuery({
    queryKey: ['tags', 'options'],
    queryFn: () => associationsApi.tags(),
    enabled: dealDialog && hasPermission('settings:read'),
  });

  useEffect(() => {
    if (deals.data) setBoardDeals(deals.data.data);
  }, [deals.data]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['pipelines', id] });
    void queryClient.invalidateQueries({ queryKey: ['deals'] });
    void queryClient.invalidateQueries({ queryKey: ['pipelines'] });
  };

  const moveStage = async (stage: Stage, up: boolean) => {
    if (!pipeline.data?.data) return;
    const stages = pipeline.data.data.stages;
    const index = stages.findIndex((item) => item.id === stage.id);
    const target = up ? index - 1 : index + 1;
    if (target < 0 || target >= stages.length) return;
    const reordered = [...stages];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setBusyStage(stage.id);
    try {
      await pipelinesApi.reorderStages(id, reordered.map((item) => item.id));
      toast.success('Stage order updated.');
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusyStage(null);
    }
  };

  const handleDeleteStage = async () => {
    if (!deletingStage || !pipeline.data) return;
    setBusyStage(deletingStage.id);
    try {
      await pipelinesApi.removeStage(id, deletingStage.id);
      toast.success('Stage deleted.');
      setDeletingStage(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusyStage(null);
    }
  };

  const handleDrop = async (stage: Stage, dealId: string) => {
    const deal = boardDeals.find((item) => item.id === dealId);
    if (!deal || deal.stageId === stage.id) return;
    const previous = boardDeals;
    setBoardDeals((current) =>
      current.map((item) =>
        item.id === dealId
          ? {
              ...item,
              stageId: stage.id,
              stage: item.stage
                ? { ...item.stage, id: stage.id, name: stage.name, probability: stage.probability }
                : null,
            }
          : item,
      ),
    );
    try {
      await dealsApi.moveStage(dealId, stage.id);
      toast.success(`Deal moved to ${stage.name}.`);
      refresh();
    } catch (error) {
      setBoardDeals(previous);
      toast.error(toMessage(error));
    }
  };

  if (pipeline.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (pipeline.isError || !pipeline.data?.data) {
    return (
      <ErrorState
        message={pipeline.error ? toMessage(pipeline.error) : 'Pipeline not found.'}
        onRetry={() => void pipeline.refetch()}
      />
    );
  }

  const record = pipeline.data.data;
  const stages = record.stages;
  const visibleDeals = boardDeals;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/pipelines')} aria-label="Back to pipelines">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">{record.name}</h2>
              {record.isDefault && <Badge variant="default">Default</Badge>}
              <Badge variant="secondary">{stages.length} stages</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {record.description || 'No description provided.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="w-44">
            <SelectField
              value=""
              onChange={(value) => navigate(`/pipelines/${value}`)}
              options={(pipelines.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
              placeholder="Switch pipeline"
            />
          </div>
          {canWriteDeal && (
            <Button onClick={() => setDealDialog(true)}>
              <Plus className="h-4 w-4" /> New deal
            </Button>
          )}
          {canWritePipeline && (
            <Button variant="outline" onClick={() => setStageDialog({ open: true })}>
              <Plus className="h-4 w-4" /> Add stage
            </Button>
          )}
        </div>
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Filter deals on this board…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="w-full sm:w-52">
            <SelectField
              value={ownerId}
              onChange={setOwnerId}
              options={(users.data?.data ?? []).map((user) => ({
                value: user.id,
                label: `${user.firstName} ${user.lastName}`,
              }))}
              placeholder="All owners"
            />
          </div>
        </div>
        <div className="p-4">
          {deals.isError ? (
            <ErrorState message={toMessage(deals.error)} onRetry={() => void deals.refetch()} />
          ) : deals.isPending ? (
            <div className="flex gap-4 overflow-hidden">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-72 w-72 shrink-0 rounded-lg" />
              ))}
            </div>
          ) : stages.length === 0 ? (
            <EmptyState message="This pipeline has no stages. Add a stage to start tracking deals." />
          ) : (
            <div className="flex gap-4 overflow-x-auto pb-3 scrollbar-thin">
              {stages.map((stage) => {
                const columnDeals = visibleDeals.filter((deal) => deal.stageId === stage.id);
                const total = columnDeals.reduce((sum, deal) => sum + Number(deal.value || 0), 0);
                const currency = columnDeals[0]?.currency ?? 'USD';
                return (
                  <div
                    key={stage.id}
                    onDragOver={(event) => {
                      if (canWriteDeal) event.preventDefault();
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const dealId = event.dataTransfer.getData('text/plain');
                      if (dealId && canWriteDeal) void handleDrop(stage, dealId);
                    }}
                    className="flex w-[288px] shrink-0 flex-col rounded-lg border border-border bg-muted/30"
                    style={stage.color ? { borderTopColor: stage.color, borderTopWidth: 3 } : undefined}
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-border px-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{stage.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {columnDeals.length} deals · {formatCurrency(total, currency)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        {stage.isWon && <Badge variant="success" className="mr-1">Won</Badge>}
                        {canWritePipeline && (
                          <>
                            <button
                              type="button"
                              disabled={busyStage === stage.id || stage.position === 0}
                              onClick={() => void moveStage(stage, true)}
                              className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
                              aria-label={`Move ${stage.name} up`}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busyStage === stage.id || stage.position === stages.length - 1}
                              onClick={() => void moveStage(stage, false)}
                              className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-30"
                              aria-label={`Move ${stage.name} down`}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setStageDialog({ open: true, stage })}
                              className="rounded p-1 text-muted-foreground hover:bg-accent"
                              aria-label={`Edit ${stage.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {canDeletePipeline && (
                              <button
                                type="button"
                                onClick={() => setDeletingStage(stage)}
                                className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                aria-label={`Delete ${stage.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex-1 space-y-2 p-2">
                      {columnDeals.length === 0 ? (
                        <p className="py-8 text-center text-xs text-muted-foreground">No deals in this stage</p>
                      ) : (
                        columnDeals.map((deal) => (
                          <div
                            key={deal.id}
                            draggable={canWriteDeal}
                            onDragStart={(event) => event.dataTransfer.setData('text/plain', deal.id)}
                            onClick={() => navigate(`/deals/${deal.id}`)}
                            className={`rounded-md border border-border bg-card p-3 shadow-sm transition-shadow hover:shadow-md ${
                              canWriteDeal ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                            }`}
                          >
                            <p className="text-sm font-medium leading-snug">{deal.name}</p>
                            <p className="mt-1 truncate text-xs text-muted-foreground">
                              {deal.customer
                                ? deal.customer.companyName || `${deal.customer.firstName} ${deal.customer.lastName ?? ''}`
                                : 'No customer'}
                            </p>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold tabular-nums">
                                {formatCurrency(deal.value, deal.currency)}
                              </span>
                              <Badge variant={deal.status === 'WON' ? 'success' : deal.status === 'LOST' ? 'destructive' : 'outline'}>
                                {formatSource(deal.status)}
                              </Badge>
                            </div>
                            <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                              <span className="truncate">
                                {deal.owner ? `${deal.owner.firstName} ${deal.owner.lastName}` : 'Unassigned'}
                              </span>
                              {deal.expectedCloseDate && (
                                <span className="flex shrink-0 items-center gap-1">
                                  <CalendarDays className="h-3 w-3" />
                                  {formatDate(deal.expectedCloseDate)}
                                </span>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      <StageFormDialog
        open={stageDialog.open}
        onOpenChange={(open) => setStageDialog({ open, stage: open ? stageDialog.stage : undefined })}
        pipelineId={id}
        stage={stageDialog.stage ?? null}
        onSaved={refresh}
      />
      <DealFormDialog
        open={dealDialog}
        onOpenChange={setDealDialog}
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
        defaultPipelineId={id}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={Boolean(deletingStage)}
        onOpenChange={(open) => !open && setDeletingStage(null)}
        title="Delete stage?"
        description="The backend requires all deals to be moved out of this stage before it can be deleted."
        busy={busyStage === deletingStage?.id}
        onConfirm={() => void handleDeleteStage()}
      />
    </div>
  );
}
