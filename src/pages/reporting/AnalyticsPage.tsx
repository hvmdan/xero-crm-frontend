import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, Building2, ListChecks, Target, TrendingUp } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  ANALYTICS_RANGES,
  RANGE_LABELS,
  resolveAnalyticsRange,
  type AnalyticsRange,
  type CustomRange,
} from '@/lib/analytics';
import { analyticsApi } from '@/lib/api/reporting';
import { activitiesApi, tasksApi } from '@/lib/api/work';
import { teamsApi } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';
import { formatCompact, formatCurrency, formatPercent, formatSource } from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import {
  AcquisitionChart,
  LeadConversionChart,
  LeadSourcesChart,
  OwnerPerformanceChart,
  RevenueTrendChart,
  StageDistributionChart,
} from '@/components/analytics/AnalyticsCharts';

type Tab = 'sales' | 'leads' | 'customers' | 'operations';

export function AnalyticsPage() {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState<Tab>('sales');
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [custom, setCustom] = useState<CustomRange>({
    from: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
    to: new Date().toISOString().slice(0, 10),
  });
  const [teamId, setTeamId] = useState('');

  const query = useMemo(
    () => ({ ...resolveAnalyticsRange(range, custom), teamId: teamId || undefined }),
    [range, custom, teamId],
  );
  const key = JSON.stringify(query);

  const sales = useQuery({ queryKey: ['analytics', 'sales', key], queryFn: () => analyticsApi.sales(query), enabled: hasPermission('analytics:read') });
  const leads = useQuery({ queryKey: ['analytics', 'leads', key], queryFn: () => analyticsApi.leads(query), enabled: hasPermission('analytics:read') });
  const revenue = useQuery({ queryKey: ['analytics', 'revenue', key], queryFn: () => analyticsApi.revenue(query), enabled: hasPermission('analytics:read') });
  const pipelines = useQuery({ queryKey: ['analytics', 'pipelines', key], queryFn: () => analyticsApi.pipelines(query), enabled: hasPermission('analytics:read') });
  const teams = useQuery({ queryKey: ['analytics', 'teams', key], queryFn: () => analyticsApi.teams(query), enabled: hasPermission('analytics:read') });
  const customers = useQuery({ queryKey: ['analytics', 'customers', key], queryFn: () => analyticsApi.customers(query), enabled: hasPermission('analytics:read') });
  const teamOptions = useQuery({ queryKey: ['teams', 'options'], queryFn: () => teamsApi.list({ limit: 100 }), enabled: hasPermission('teams:read') });

  const taskCounts = useQuery({
    queryKey: ['analytics', 'task-counts'],
    queryFn: async () => {
      const [total, completed, overdue] = await Promise.all([
        tasksApi.list({ limit: 1 }),
        tasksApi.list({ status: 'COMPLETED', limit: 1 }),
        tasksApi.list({ overdue: true, limit: 1 }),
      ]);
      return {
        total: total.meta?.total ?? 0,
        completed: completed.meta?.total ?? 0,
        overdue: overdue.meta?.total ?? 0,
      };
    },
    enabled: hasPermission('tasks:read'),
  });
  const activityCounts = useQuery({
    queryKey: ['analytics', 'activity-counts'],
    queryFn: async () => {
      const types = ['CALL', 'MEETING', 'EMAIL', 'WHATSAPP', 'NOTE'] as const;
      const results = await Promise.all(types.map((type) => activitiesApi.list({ type, limit: 1 })));
      return types.map((type, index) => ({
        type,
        count: results[index].meta?.total ?? 0,
      }));
    },
    enabled: hasPermission('activities:read'),
  });

  const isLoading = [sales, leads, revenue, pipelines, teams, customers].some((query) => query.isPending && query.fetchStatus !== 'idle');
  const error = [sales, leads, revenue, pipelines, teams, customers].find((query) => query.isError);

  const tabs: Array<{ key: Tab; label: string; icon: typeof TrendingUp }> = [
    { key: 'sales', label: 'Sales', icon: TrendingUp },
    { key: 'leads', label: 'Leads', icon: Target },
    { key: 'customers', label: 'Customers', icon: Building2 },
    { key: 'operations', label: 'Operations', icon: Activity },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Advanced analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">Server-side aggregations across your workspace records.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1">
            {ANALYTICS_RANGES.filter((item) => item !== 'custom').map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setRange(item)}
                className={cn(
                  'rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                  range === item ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {RANGE_LABELS[item]}
              </button>
            ))}
          </div>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className={cn(range === 'custom' && 'border-primary text-primary')}>
                Custom
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Custom date range</DialogTitle><DialogDescription>Both dates are sent to the backend for server-side aggregation.</DialogDescription></DialogHeader>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><p className="mb-1.5 text-sm font-medium">From</p><Input type="date" value={custom.from} onChange={(event) => setCustom({ ...custom, from: event.target.value })} /></div>
                <div><p className="mb-1.5 text-sm font-medium">To</p><Input type="date" value={custom.to} onChange={(event) => setCustom({ ...custom, to: event.target.value })} /></div>
              </div>
              <DialogFooter><Button disabled={!custom.from || !custom.to} onClick={() => setRange('custom')}>Apply</Button></DialogFooter>
            </DialogContent>
          </Dialog>
          <div className="w-40">
            <SelectField
              value={teamId}
              onChange={setTeamId}
              options={(teamOptions.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
              placeholder="All teams"
            />
          </div>
        </div>
      </div>

      {!hasPermission('analytics:read') && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-400">
          Aggregated analytics require <code>analytics:read</code>. Operational counts below use their own permissions.
        </div>
      )}

      <div className="flex gap-1 overflow-x-auto border-b border-border scrollbar-thin">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                tab === item.key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4" /> {item.label}
            </button>
          );
        })}
      </div>

      {error && (
        <ErrorState message={toMessage(error.error)} onRetry={() => { void sales.refetch(); void leads.refetch(); void customers.refetch(); }} />
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-32 rounded-lg" />)}
        </div>
      ) : tab === 'sales' ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Revenue" value={sales.data?.data ? formatCurrency(sales.data.data.revenue) : '—'} hint="Won deal value" />
            <Metric label="Win rate" value={sales.data?.data ? formatPercent(sales.data.data.winRate) : '—'} hint={`${sales.data?.data.wonDeals ?? 0} won / ${sales.data?.data.lostDeals ?? 0} lost`} />
            <Metric label="Average deal" value={sales.data?.data ? formatCurrency(sales.data.data.averageDealValue) : '—'} hint="Won deals only" />
            <Metric label="Open deals" value={sales.data?.data ? formatCompact(sales.data.data.openDeals) : '—'} hint="Currently active" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-sm">Revenue trend</CardTitle></CardHeader>
              <CardContent>{revenue.data?.data.length ? <RevenueTrendChart data={revenue.data.data} /> : <EmptyState message="No closed-won revenue in this range." />}</CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Pipeline distribution</CardTitle></CardHeader>
              <CardContent>{pipelines.data?.data.length ? <StageDistributionChart data={pipelines.data.data} /> : <EmptyState message="No pipeline stages or deals in this range." />}</CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle className="text-sm">Performance by owner</CardTitle></CardHeader>
            <CardContent>{teams.data?.data.length ? <OwnerPerformanceChart data={teams.data.data} /> : <EmptyState message="No owner-level deal data in this range." />}</CardContent>
          </Card>
        </div>
      ) : tab === 'leads' ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Total leads" value={leads.data?.data ? formatCompact(leads.data.data.totalLeads) : '—'} hint="Created in range" />
            <Metric label="Conversion rate" value={leads.data?.data ? formatPercent(leads.data.data.conversionRate) : '—'} hint={`${leads.data?.data.converted ?? 0} converted`} />
            <Metric label="Qualified" value={leads.data?.data ? formatCompact(leads.data.data.qualified) : '—'} hint="Qualified / proposal / negotiation" />
            <Metric label="Disqualified" value={leads.data?.data ? formatCompact(leads.data.data.disqualified) : '—'} hint="Marked disqualified" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-sm">Lead sources</CardTitle></CardHeader>
              <CardContent>{leads.data?.data.bySource.length ? <LeadSourcesChart data={leads.data.data.bySource} /> : <EmptyState message="No lead source data in this range." />}</CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Conversion by source</CardTitle></CardHeader>
              <CardContent>{leads.data?.data.bySource.length ? <LeadConversionChart data={leads.data.data.bySource} /> : <EmptyState message="No lead source data in this range." />}</CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><BarChart3 className="h-4 w-4" /> Score distribution</CardTitle></CardHeader>
            <CardContent>
              <EmptyState message="The backend does not expose a lead-score distribution aggregation. Average score is available: " />
              <p className="text-center text-sm font-medium">{leads.data?.data ? Math.round(leads.data.data.averageScore) : '—'} average score</p>
            </CardContent>
          </Card>
        </div>
      ) : tab === 'customers' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Customer acquisition by month</CardTitle></CardHeader>
            <CardContent>{customers.data?.data.length ? <AcquisitionChart data={customers.data.data} /> : <EmptyState message="No customer acquisition in this range." />}</CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">Monthly detail</CardTitle></CardHeader>
            <CardContent>
              {customers.data?.data.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-border text-left text-xs uppercase text-muted-foreground"><th className="py-2">Month</th><th>New customers</th><th>With source</th></tr></thead>
                    <tbody>
                      {customers.data.data.map((row) => (
                        <tr key={row.month} className="border-b border-border/50 last:border-0"><td className="py-2">{row.month}</td><td className="tabular-nums">{row.customers}</td><td className="tabular-nums">{row.sourced}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <EmptyState message="No customer records in this range." />}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">Segmentation</CardTitle></CardHeader>
            <CardContent><EmptyState message="The backend does not expose customer segmentation. Source counts are shown above where available." /></CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric label="All tasks" value={taskCounts.data ? formatCompact(taskCounts.data.total) : '—'} hint="All statuses" icon={ListChecks} />
            <Metric label="Completed" value={taskCounts.data ? formatCompact(taskCounts.data.completed) : '—'} hint="Backend status filter" />
            <Metric label="Overdue" value={taskCounts.data ? formatCompact(taskCounts.data.overdue) : '—'} hint="Past due and not completed" />
          </div>
          <Card>
            <CardHeader><CardTitle className="text-sm">Activity volume by type</CardTitle></CardHeader>
            <CardContent>
              {activityCounts.data?.some((item) => item.count > 0) ? (
                <div className="space-y-2">
                  {activityCounts.data.map((item) => (
                    <div key={item.type} className="flex items-center justify-between rounded-md border border-border/60 px-3 py-2 text-sm">
                      <span>{formatSource(item.type)}</span>
                      <Badge variant="secondary" className="tabular-nums">{item.count}</Badge>
                    </div>
                  ))}
                </div>
              ) : <EmptyState message="No activities recorded." />}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">User performance</CardTitle></CardHeader>
            <CardContent><EmptyState message="Only owner-level deal performance is available (Sales tab). Task-per-user aggregation is not provided by the backend." /></CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, hint, icon: Icon }: { label: string; value: string; hint?: string; icon?: typeof TrendingUp }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="mt-2 truncate text-xl font-semibold tabular-nums">{value}</p>
          {hint && <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>}
        </div>
        {Icon && <Icon className="h-4 w-4 shrink-0 text-primary" />}
      </div>
    </Card>
  );
}
