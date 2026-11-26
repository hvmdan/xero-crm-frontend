import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  FileText,
  Mail,
  MessageCircle,
  Phone,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { EmptyState, Panel, PanelSkeleton } from './Panel';
import { cn, formatDate } from '@/lib/utils';
import { formatCurrency, formatSource } from '@/lib/dashboard';
import type { ActivityItem, DealListItem, LeadListItem } from '@/lib/api/dashboard';

type Tab = 'activity' | 'leads' | 'deals';

const ACTIVITY_ICONS: Record<string, typeof Phone> = {
  CALL: Phone,
  MEETING: CalendarDays,
  EMAIL: Mail,
  SMS: MessageCircle,
  WHATSAPP: MessageCircle,
  NOTE: FileText,
  DOCUMENT: FileText,
  STATUS_CHANGE: Sparkles,
};

interface Props {
  activities: ActivityItem[];
  leads: LeadListItem[];
  deals: DealListItem[];
  loading: boolean;
  permissions: { activities: boolean; leads: boolean; deals: boolean };
}

export function RecentActivity({ activities, leads, deals, loading, permissions }: Props) {
  const available = (['activity', 'leads', 'deals'] as Tab[]).filter((tab) =>
    tab === 'activity' ? permissions.activities : tab === 'leads' ? permissions.leads : permissions.deals,
  );
  const [tab, setTab] = useState<Tab>(available[0] ?? 'activity');
  const activeTab = available.includes(tab) ? tab : (available[0] ?? 'activity');

  return (
    <Panel
      title="Recent activity"
      description="Latest records across your workspace"
      className="lg:col-span-2"
      action={
        <Link
          to={activeTab === 'activity' ? '/activities' : activeTab === 'leads' ? '/leads' : '/deals'}
          className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          View all <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      }
    >
      <div className="mb-4 flex gap-1 rounded-lg bg-muted/60 p-1">
        {available.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              'flex-1 rounded-md px-2 py-1.5 text-xs font-medium capitalize transition-colors',
              activeTab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {key}
          </button>
        ))}
      </div>

      {loading ? (
        <PanelSkeleton rows={4} />
      ) : activeTab === 'activity' ? (
        activities.length === 0 ? (
          <EmptyState message="No activities recorded yet. Calls, meetings and notes will appear here." />
        ) : (
          <ul className="space-y-4">
            {activities.map((item) => {
              const Icon = ACTIVITY_ICONS[item.type] ?? FileText;
              return (
                <li key={item.id} className="flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.subject || formatSource(item.type)}</p>
                    <p className="truncate text-xs text-muted-foreground">{item.body || 'No details recorded'}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{formatDate(item.occurredAt)}</span>
                </li>
              );
            })}
          </ul>
        )
      ) : activeTab === 'leads' ? (
        leads.length === 0 ? (
          <EmptyState message="No leads yet. New leads will appear here as they are created." />
        ) : (
          <ul className="space-y-3">
            {leads.map((lead) => (
              <li key={lead.id} className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/10 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {lead.firstName[0]}
                  {lead.lastName?.[0] ?? ''}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {lead.firstName} {lead.lastName ?? ''}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{lead.company || formatSource(lead.source)}</p>
                </div>
                <Badge variant="outline" className="shrink-0">{lead.score}</Badge>
                <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:block">{formatDate(lead.createdAt)}</span>
              </li>
            ))}
          </ul>
        )
      ) : deals.length === 0 ? (
        <EmptyState message="No deals yet. Deals will appear here as your pipeline grows." />
      ) : (
        <ul className="space-y-3">
          {deals.map((deal) => (
            <li key={deal.id} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{deal.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {deal.stage?.name ?? deal.pipeline?.name ?? formatSource(deal.status)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-medium tabular-nums">
                {formatCurrency(deal.value, deal.currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
