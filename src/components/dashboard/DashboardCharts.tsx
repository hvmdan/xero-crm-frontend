import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '@/providers/ThemeProvider';
import { formatSource } from '@/lib/dashboard';
import type { LeadAnalytics, PipelineStageStat, RevenuePoint } from '@/lib/api/dashboard';

const CHART_COLORS = ['#6366f1', '#8b5cf6', '#a78bfa', '#38bdf8', '#34d399', '#fbbf24', '#f472b6'];

function useChartTheme() {
  const { theme } = useTheme();
  return {
    axis: theme === 'dark' ? '#94a3b8' : '#64748b',
    grid: theme === 'dark' ? '#1e293b' : '#e8ecf3',
    tooltipBg: theme === 'dark' ? '#111827' : '#ffffff',
    tooltipBorder: theme === 'dark' ? '#334155' : '#e2e8f0',
    tooltipText: theme === 'dark' ? '#f1f5f9' : '#0f172a',
  };
}

function tooltipStyle(theme: ReturnType<typeof useChartTheme>) {
  return {
    backgroundColor: theme.tooltipBg,
    border: `1px solid ${theme.tooltipBorder}`,
    borderRadius: 10,
    fontSize: 12,
    color: theme.tooltipText,
    boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
  };
}

export function RevenueTrendChart({ data }: { data: RevenuePoint[] }) {
  const theme = useChartTheme();
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.grid} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} width={52} />
        <Tooltip contentStyle={tooltipStyle(theme)} formatter={(value) => Number(value).toLocaleString()} />
        <Area
          type="monotone"
          dataKey="revenue"
          name="Revenue"
          stroke="#6366f1"
          strokeWidth={2}
          fill="url(#revenueFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function LeadSourcesChart({ leads }: { leads: LeadAnalytics }) {
  const theme = useChartTheme();
  const data = useMemo(
    () => leads.bySource.map((item) => ({ name: formatSource(item.source), value: item.total })),
    [leads.bySource],
  );
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3} rootTabIndex={-1}>
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle(theme)} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-2 text-xs sm:w-auto sm:min-w-[140px] sm:grid-cols-1">
        {data.map((entry, index) => (
          <li key={entry.name} className="flex items-center gap-2 text-muted-foreground">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
            />
            <span className="truncate">{entry.name}</span>
            <span className="ml-auto font-medium tabular-nums text-foreground">{entry.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LeadConversionChart({ leads }: { leads: LeadAnalytics }) {
  const theme = useChartTheme();
  const data = useMemo(
    () =>
      leads.bySource.map((item) => ({
        name: formatSource(item.source),
        total: item.total,
        converted: item.converted,
      })),
    [leads.bySource],
  );
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.grid} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} width={36} />
        <Tooltip contentStyle={tooltipStyle(theme)} cursor={{ fill: theme.grid, opacity: 0.4 }} />
        <Bar dataKey="total" name="Leads" fill="#c7d2fe" radius={[4, 4, 0, 0]} maxBarSize={28} />
        <Bar dataKey="converted" name="Converted" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PipelineDistributionChart({ pipelines }: { pipelines: PipelineStageStat[] }) {
  const theme = useChartTheme();
  const data = useMemo(() => {
    const byStage = new Map<string, number>();
    for (const item of pipelines) {
      byStage.set(item.stage, (byStage.get(item.stage) ?? 0) + item.deals);
    }
    return [...byStage.entries()].map(([name, deals]) => ({ name, deals }));
  }, [pipelines]);

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.grid} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 10 }} interval={0} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} width={36} />
        <Tooltip contentStyle={tooltipStyle(theme)} cursor={{ fill: theme.grid, opacity: 0.4 }} />
        <Bar dataKey="deals" name="Deals" fill="#8b5cf6" radius={[4, 4, 0, 0]} maxBarSize={42} />
      </BarChart>
    </ResponsiveContainer>
  );
}
