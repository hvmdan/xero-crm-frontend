import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Building2,
  CircleDollarSign,
  ListChecks,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { dashboardApi } from '@/lib/api/dashboard';
import {
  formatCompact,
  formatCurrency,
  formatPercent,
  resolveRange,
  type CustomRange,
  type RangeKey,
} from '@/lib/dashboard';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DateRangeFilter } from '@/components/dashboard/DateRangeFilter';
import { StatCard } from '@/components/dashboard/StatCard';
import { ChartSkeleton, EmptyState, ErrorState, Panel } from '@/components/dashboard/Panel';
import {
  LeadConversionChart,
  LeadSourcesChart,
  PipelineDistributionChart,
  RevenueTrendChart,
} from '@/components/dashboard/DashboardCharts';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { TasksOverview } from '@/components/dashboard/TasksOverview';
import { LottieOrb } from '@/components/fx/LottieOrb';

export function DashboardPage() {
  const { hasPermission } = useAuth();
  const [rangeKey, setRangeKey] = useState<RangeKey>('30d');
  const [custom, setCustom] = useState<CustomRange>({
    from: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
    to: new Date().toISOString().slice(0, 10),
  });
  const range = useMemo(() => resolveRange(rangeKey, custom), [rangeKey, custom]);
  const rangeKeyString = JSON.stringify(range);

  const canAnalytics = hasPermission('analytics:read');
  const canCustomers = hasPermission('customers:read');
  const canLeads = hasPermission('leads:read');
  const canDeals = hasPermission('deals:read');
  const canActivities = hasPermission('activities:read');
  const canTasks = hasPermission('tasks:read');

  const overview = useQuery({
    queryKey: ['analytics', 'dashboard', rangeKeyString],
    queryFn: () => dashboardApi.overview(range),
    enabled: canAnalytics,
  });
  const pipelines = useQuery({
    queryKey: ['analytics', 'pipelines', rangeKeyString],
    queryFn: () => dashboardApi.pipelines(range),
    enabled: canAnalytics,
  });
  const customers = useQuery({
    queryKey: ['customers', 'count'],
    queryFn: () => dashboardApi.customerCount(),
    enabled: canCustomers,
  });
  const leads = useQuery({
    queryKey: ['dashboard', 'recent-leads'],
    queryFn: () => dashboardApi.recentLeads(),
    enabled: canLeads,
  });
  const deals = useQuery({
    queryKey: ['dashboard', 'recent-deals'],
    queryFn: () => dashboardApi.recentDeals(),
    enabled: canDeals,
  });
  const activities = useQuery({
    queryKey: ['dashboard', 'recent-activities'],
    queryFn: () => dashboardApi.recentActivities(),
    enabled: canActivities,
  });
  const pending = useQuery({
    queryKey: ['dashboard', 'tasks-pending'],
    queryFn: () => dashboardApi.pendingTasks(),
    enabled: canTasks,
  });
  const overdue = useQuery({
    queryKey: ['dashboard', 'tasks-overdue'],
    queryFn: () => dashboardApi.overdueTasks(),
    enabled: canTasks,
  });
  const upcoming = useQuery({
    queryKey: ['dashboard', 'tasks-upcoming'],
    queryFn: () => dashboardApi.upcomingTasks(),
    enabled: canTasks,
  });

  const isPending = (query: { isPending: boolean }, enabled: boolean) => enabled && query.isPending;
  const loading = [
    isPending(overview, canAnalytics),
    isPending(pipelines, canAnalytics),
    isPending(customers, canCustomers),
    isPending(leads, canLeads),
    isPending(deals, canDeals),
    isPending(activities, canActivities),
    isPending(pending, canTasks),
    isPending(overdue, canTasks),
    isPending(upcoming, canTasks),
  ].some(Boolean);

  const sales = overview.data?.data.sales;
  const leadStats = overview.data?.data.leads;
  const revenue = overview.data?.data.revenue ?? [];
  const pipelineData = pipelines.data?.data ?? [];
  const customerCount = customers.data?.meta?.total ?? 0;
  const pendingCount = pending.data?.meta?.total ?? 0;
  const overdueCount = overdue.data?.meta?.total ?? 0;

  const statCards = [
    {
      label: 'Total leads',
      value: leadStats ? formatCompact(leadStats.totalLeads) : '—',
      numeric: leadStats?.totalLeads,
      format: formatCompact,
      hint: leadStats ? `${formatPercent(leadStats.conversionRate)} conversion rate` : undefined,
      icon: Target,
      tone: 'primary' as const,
    },
    {
      label: 'Total customers',
      value: canCustomers ? formatCompact(customerCount) : '—',
      numeric: canCustomers ? customerCount : undefined,
      format: formatCompact,
      hint: canCustomers ? 'Across all records' : 'Requires customers:read',
      icon: Building2,
      tone: 'indigo' as const,
    },
    {
      label: 'Active deals',
      value: sales ? formatCompact(sales.openDeals) : '—',
      numeric: sales?.openDeals,
      format: formatCompact,
      hint: sales ? `${formatPercent(sales.winRate)} win rate` : undefined,
      icon: TrendingUp,
      tone: 'emerald' as const,
    },
    {
      label: 'Total revenue',
      value: sales ? formatCurrency(sales.revenue) : '—',
      numeric: sales?.revenue,
      format: formatCurrency,
      spark: revenue.length > 1 ? revenue.map((point) => point.revenue) : undefined,
      hint: sales ? `${sales.wonDeals} deals won` : undefined,
      icon: CircleDollarSign,
      tone: 'cyan' as const,
    },
    {
      label: 'Pending tasks',
      value: canTasks ? formatCompact(pendingCount) : '—',
      numeric: canTasks ? pendingCount : undefined,
      format: formatCompact,
      hint: canTasks ? `${overdueCount} overdue` : 'Requires tasks:read',
      icon: ListChecks,
      tone: 'amber' as const,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="glass animate-fade-up relative overflow-hidden rounded-2xl p-6 lg:p-8">
        <div className="bg-aurora-mesh pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute -right-12 -top-28 h-72 w-72 opacity-80">
          <LottieOrb className="h-full w-full" />
        </div>
        <div className="relative z-[1] flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="chip">
              <span className="bg-aurora-emerald h-1.5 w-1.5 rounded-full shadow-[0_0_8px_2px_hsl(var(--aurora-emerald)/0.6)]" />
              Live · Ops Console
            </span>
            <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight lg:text-[2rem]">
              Revenue <span className="aurora-text">command center</span>
            </h2>
            <p className="text-balance mt-2 max-w-xl text-sm text-muted-foreground">
              Live performance across leads, deals and revenue — streamed straight from your workspace.
            </p>
          </div>
          <DateRangeFilter
            value={rangeKey}
            custom={custom}
            onChange={setRangeKey}
            onCustomChange={setCustom}
          />
        </div>
      </section>

      {!canAnalytics && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-700 dark:text-amber-400">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Analytics data requires the <code>analytics:read</code> permission. Other sections remain available.</span>
        </div>
      )}

      {overview.isError && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <span>Analytics could not be loaded: {overview.error?.message ?? 'request failed'}.</span>
          <Button variant="outline" size="sm" onClick={() => void overview.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </Button>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {loading && statCards.every((card) => card.value === '—')
          ? Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-[126px] rounded-lg" />)
          : statCards.map((card, index) => <StatCard key={card.label} index={index} {...card} />)}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Panel title="Revenue trend" description="Closed-won revenue by month">
          {!canAnalytics ? (
            <EmptyState message="You do not have permission to view analytics." />
          ) : overview.isError ? (
            <ErrorState message={overview.error?.message ?? 'Request failed'} onRetry={() => void overview.refetch()} />
          ) : revenue.length === 0 ? (
            <EmptyState message="No closed-won revenue in this period." />
          ) : (
            <RevenueTrendChart data={revenue} />
          )}
        </Panel>

        <Panel title="Pipeline distribution" description="Deals by stage across all pipelines">
          {!canAnalytics ? (
            <EmptyState message="You do not have permission to view analytics." />
          ) : loading && pipelineData.length === 0 ? (
            <ChartSkeleton />
          ) : pipelineData.length === 0 ? (
            <EmptyState message="No pipeline stages or deals in this period." />
          ) : (
            <PipelineDistributionChart pipelines={pipelineData} />
          )}
        </Panel>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Panel title="Lead sources" description="Total leads per source">
          {!canAnalytics ? (
            <EmptyState message="You do not have permission to view analytics." />
          ) : !leadStats?.bySource.length ? (
            <EmptyState message="No lead source data in this period." />
          ) : (
            <LeadSourcesChart leads={leadStats} />
          )}
        </Panel>

        <Panel title="Lead conversion" description="Created vs converted by source">
          {!canAnalytics ? (
            <EmptyState message="You do not have permission to view analytics." />
          ) : !leadStats?.bySource.length ? (
            <EmptyState message="No lead source data in this period." />
          ) : (
            <LeadConversionChart leads={leadStats} />
          )}
        </Panel>

        <TasksOverview
          pending={pendingCount}
          overdue={overdueCount}
          upcoming={upcoming.data?.data ?? []}
          loading={isPending(pending, canTasks) || isPending(overdue, canTasks) || isPending(upcoming, canTasks)}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <RecentActivity
          activities={activities.data?.data ?? []}
          leads={leads.data?.data ?? []}
          deals={deals.data?.data ?? []}
          loading={loading}
          permissions={{ activities: canActivities, leads: canLeads, deals: canDeals }}
        />
        <Panel title="Customer acquisition" description="New customers by month">
          {!canAnalytics ? (
            <EmptyState message="You do not have permission to view analytics." />
          ) : !(overview.data?.data.acquisition.length) ? (
            <EmptyState message="No customer acquisition data in this period." />
          ) : (
            <div className="space-y-3">
              {overview.data.data.acquisition.map((point) => (
                <div key={point.month} className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{point.month}</span>
                  <span className="font-medium tabular-nums">{point.customers} new</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </section>
    </div>
  );
}
