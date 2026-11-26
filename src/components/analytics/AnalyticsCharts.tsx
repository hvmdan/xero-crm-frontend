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
import type { AcquisitionPoint, LeadSourceStat, PipelinePoint, RevenuePoint, TeamPoint } from '@/lib/analytics';

const COLORS = ['#6366f1', '#8b5cf6', '#a78bfa', '#38bdf8', '#34d399', '#fbbf24', '#f472b6'];

function useThemeColors() {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  return {
    axis: dark ? '#94a3b8' : '#64748b',
    grid: dark ? '#1e293b' : '#e8ecf3',
    tooltip: {
      backgroundColor: dark ? '#111827' : '#ffffff',
      border: `1px solid ${dark ? '#334155' : '#e2e8f0'}`,
      borderRadius: 10,
      fontSize: 12,
      color: dark ? '#f1f5f9' : '#0f172a',
    },
  };
}

export function RevenueTrendChart({ data }: { data: RevenuePoint[] }) {
  const theme = useThemeColors();
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
        <defs>
          <linearGradient id="analyticsRevenue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={theme.grid} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} width={56} />
        <Tooltip contentStyle={theme.tooltip} formatter={(value) => Number(value).toLocaleString()} />
        <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#6366f1" strokeWidth={2} fill="url(#analyticsRevenue)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function AcquisitionChart({ data }: { data: AcquisitionPoint[] }) {
  const theme = useThemeColors();
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
        <defs>
          <linearGradient id="analyticsCustomers" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={theme.grid} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} width={40} />
        <Tooltip contentStyle={theme.tooltip} />
        <Area type="monotone" dataKey="customers" name="New customers" stroke="#8b5cf6" strokeWidth={2} fill="url(#analyticsCustomers)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function StageDistributionChart({ data }: { data: PipelinePoint[] }) {
  const theme = useThemeColors();
  const rows = data.map((item) => ({ name: item.stage, deals: item.deals, value: item.value }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={theme.grid} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 10 }} interval={0} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} width={40} />
        <Tooltip contentStyle={theme.tooltip} cursor={{ fill: theme.grid, opacity: 0.4 }} />
        <Bar dataKey="deals" name="Deals" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={46} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function OwnerPerformanceChart({ data }: { data: TeamPoint[] }) {
  const theme = useThemeColors();
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -8 }} layout="vertical">
        <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke={theme.grid} />
        <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} />
        <YAxis type="category" dataKey="owner" tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} width={92} />
        <Tooltip contentStyle={theme.tooltip} formatter={(value) => Number(value).toLocaleString()} />
        <Bar dataKey="revenue" name="Won revenue" fill="#8b5cf6" radius={[0, 4, 4, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function LeadSourcesChart({ data }: { data: LeadSourceStat[] }) {
  const theme = useThemeColors();
  const rows = data.map((item) => ({ name: formatSource(item.source), value: item.total }));
  return (
    <div className="flex flex-col items-center gap-4 lg:flex-row">
      <ResponsiveContainer width="100%" height={240}>
        <PieChart>
          <Pie data={rows} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3} rootTabIndex={-1}>
            {rows.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}
          </Pie>
          <Tooltip contentStyle={theme.tooltip} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="grid w-full grid-cols-2 gap-2 text-xs lg:w-52 lg:grid-cols-1">
        {rows.map((entry, index) => (
          <li key={entry.name} className="flex items-center gap-2 text-muted-foreground">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
            <span className="truncate">{entry.name}</span>
            <span className="ml-auto font-medium tabular-nums text-foreground">{entry.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LeadConversionChart({ data }: { data: LeadSourceStat[] }) {
  const theme = useThemeColors();
  const rows = data.map((item) => ({
    name: formatSource(item.source),
    total: item.total,
    converted: item.converted,
  }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={theme.grid} />
        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: theme.axis, fontSize: 11 }} width={40} />
        <Tooltip contentStyle={theme.tooltip} cursor={{ fill: theme.grid, opacity: 0.4 }} />
        <Bar dataKey="total" name="Leads" fill="#c7d2fe" radius={[4, 4, 0, 0]} maxBarSize={26} />
        <Bar dataKey="converted" name="Converted" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={26} />
      </BarChart>
    </ResponsiveContainer>
  );
}
