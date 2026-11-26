import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState, EmptyState } from '@/components/dashboard/Panel';
import { rbacApi, type Permission } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';
import { cn } from '@/lib/utils';

export function RoleDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission, hasRole, user } = useAuth();
  const canWrite = hasPermission('roles:write');
  const isAdmin = hasRole('ADMIN') || hasRole('SUPER_ADMIN');
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const role = useQuery({ queryKey: ['roles', id], queryFn: () => rbacApi.role(id), enabled: Boolean(id) });
  const permissions = useQuery({ queryKey: ['permissions'], queryFn: () => rbacApi.permissions(), enabled: canWrite && hasPermission('roles:read') });
  const members = useQuery({ queryKey: ['roles', id, 'members'], queryFn: () => rbacApi.roleMembers(id), enabled: Boolean(id) && hasPermission('users:read') });

  useEffect(() => {
    if (role.data?.data) setSelected(role.data.data.permissions.map((permission) => permission.id));
  }, [role.data]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['roles', id] });
    void queryClient.invalidateQueries({ queryKey: ['roles'] });
  };

  const record = role.data?.data;
  const privileged = Boolean(record && (record.name === 'ADMIN' || record.name === 'SUPER_ADMIN'));
  const editable = canWrite && (!privileged || isAdmin);

  const availablePermissions = useMemo(() => {
    const all = permissions.data?.data ?? [];
    return isAdmin ? all : all.filter((permission) => (user?.permissions ?? []).includes(permission.name));
  }, [permissions.data, isAdmin, user]);

  const grouped = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const permission of availablePermissions) {
      map.set(permission.resource, [...(map.get(permission.resource) ?? []), permission]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [availablePermissions]);

  const save = async () => {
    if (!record) return;
    setBusy(true);
    try {
      await rbacApi.assignPermissions(record.id, selected);
      toast.success('Role permissions updated.');
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  if (role.isPending) return <div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-96 w-full rounded-lg" /></div>;
  if (role.isError || !record) return <ErrorState message={role.error ? toMessage(role.error) : 'Role not found.'} onRetry={() => void role.refetch()} />;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/roles')} aria-label="Back to roles"><ArrowLeft className="h-5 w-5" /></Button>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">{record.name}</h2>
            {record.isSystem && <Badge variant="secondary">System role</Badge>}
            {privileged && <Badge variant="default">Privileged</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{record.description || 'No description provided.'}</p>
        </div>
      </div>

      {!isAdmin && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          You can only grant permissions you already hold. Privileged roles cannot be modified without administrator access — the backend enforces this.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm">Permissions ({selected.length})</CardTitle>
            {editable && <Button size="sm" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save permissions'}</Button>}
          </CardHeader>
          <CardContent>
            {!editable ? <EmptyState message="You cannot change permissions for this role." /> : grouped.length === 0 ? <EmptyState message="No permissions available to assign." /> : (
              <div className="max-h-[560px] space-y-5 overflow-y-auto pr-2 scrollbar-thin">
                {grouped.map(([resource, items]) => (
                  <div key={resource}>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{resource}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {items.map((permission) => {
                        const checked = selected.includes(permission.id);
                        return (
                          <label
                            key={permission.id}
                            className={cn(
                              'flex cursor-pointer items-start gap-2 rounded-md border p-2.5 text-sm transition-colors',
                              checked ? 'border-primary/40 bg-primary/5' : 'border-border hover:bg-accent',
                            )}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setSelected((current) =>
                                  checked ? current.filter((id) => id !== permission.id) : [...current, permission.id],
                                )
                              }
                              className={cn(
                                'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                                checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                              )}
                              aria-label={`Toggle ${permission.name}`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </button>
                            <span className="min-w-0">
                              <span className="block truncate font-medium">{permission.action}</span>
                              <span className="block truncate text-xs text-muted-foreground">{permission.description || permission.name}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Members ({members.data?.meta?.total ?? 0})</CardTitle></CardHeader>
          <CardContent>
            {!hasPermission('users:read') ? <EmptyState message="You do not have permission to view members." />
              : members.data?.data.length ? (
                <ul className="space-y-2">
                  {members.data.data.map((member) => (
                    <li key={member.id} className="rounded-lg border border-border/60 p-2.5">
                      <button type="button" className="text-sm font-medium hover:underline" onClick={() => navigate(`/employees/${member.id}`)}>{member.firstName} {member.lastName}</button>
                      <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState message="No users assigned to this role." />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
