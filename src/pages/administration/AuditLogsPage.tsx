import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ScrollText, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { SelectField } from '@/components/common/FormField';
import {
  AUDIT_ACTIONS,
  auditApi,
  type AuditAction,
} from '@/lib/api/administration';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

const ACTION_VARIANT: Record<string, 'success' | 'destructive' | 'secondary' | 'warning' | 'default'> = {
  CREATE: 'success', UPDATE: 'default', DELETE: 'destructive', LOGIN: 'success', LOGIN_FAILED: 'destructive',
  LOGOUT: 'secondary', PASSWORD_CHANGE: 'warning', PASSWORD_RESET: 'warning', TOKEN_REFRESH: 'secondary',
  TWO_FACTOR_ENABLE: 'success', TWO_FACTOR_DISABLE: 'destructive', ROLE_ASSIGN: 'warning',
  PERMISSION_GRANT: 'warning', EXPORT: 'secondary', WEBHOOK_DELIVERY: 'secondary',
};

export function AuditLogsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['audit-logs', page, action, entityType],
    queryFn: () => auditApi.list({
      page,
      limit: 20,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      action: (action || undefined) as AuditAction | undefined,
      entityType: entityType || undefined,
    }),
  });

  const items = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return list.data?.data ?? [];
    return (list.data?.data ?? []).filter((item) =>
      [item.entityType, item.entityId, item.actorId, item.ip, JSON.stringify(item.changes ?? {})]
        .some((value) => value?.toLowerCase().includes(term)),
    );
  }, [list.data, search]);

  const entityTypes = useMemo(
    () => [...new Set((list.data?.data ?? []).map((item) => item.entityType))].sort(),
    [list.data],
  );

  return (
    <div className="space-y-5">
      <div><h2 className="text-2xl font-semibold tracking-tight">Audit logs</h2><p className="mt-1 text-sm text-muted-foreground">Tenant-scoped record of security and data mutations.</p></div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search actor, entity or details…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="w-44">
            <SelectField value={action} onChange={(v) => { setAction(v); setPage(1); }} options={AUDIT_ACTIONS.map((a) => ({ value: a, label: a.replace(/_/g, ' ') }))} placeholder="All actions" />
          </div>
          <div className="w-44">
            <SelectField value={entityType} onChange={(v) => { setEntityType(v); setPage(1); }} options={entityTypes.map((t) => ({ value: t, label: t }))} placeholder="All resources" />
          </div>
        </div>
        <div className="p-4">
          {list.isError ? <ErrorState message={toMessage(list.error)} onRetry={() => void list.refetch()} />
            : list.isPending ? <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
            : items.length === 0 ? <EmptyState message="No audit entries match your filters." />
            : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead><tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="py-2">When</th><th>Action</th><th>Resource</th><th>Actor</th><th>Details</th></tr></thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id} className="border-b border-border/50 last:border-0">
                        <td className="whitespace-nowrap py-2 text-xs text-muted-foreground">{formatDate(item.createdAt)}</td>
                        <td><Badge variant={ACTION_VARIANT[item.action] ?? 'secondary'}>{item.action.replace(/_/g, ' ')}</Badge></td>
                        <td className="truncate">{item.entityType}{item.entityId ? `: ${item.entityId.slice(0, 8)}` : ''}</td>
                        <td className="truncate text-xs text-muted-foreground">{item.actorId ? `${item.actorId.slice(0, 8)} (${item.actorType})` : item.actorType}</td>
                        <td>
                          <button type="button" className="text-xs text-primary hover:underline" onClick={() => setExpanded(expanded === item.id ? null : item.id)}>
                            {expanded === item.id ? 'Hide' : 'View'}
                          </button>
                          {expanded === item.id && (
                            <pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2 text-[11px] scrollbar-thin">
                              {JSON.stringify({ actorId: item.actorId, entityId: item.entityId, ip: item.ip, changes: item.changes }, null, 2)}
                            </pre>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><ScrollText className="h-3.5 w-3.5" /> {list.data?.meta?.total ?? 0} entries</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1 || list.isPending} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span>Page {page}</span>
            <Button variant="outline" size="sm" disabled={!list.data?.meta?.hasNext || list.isPending} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
