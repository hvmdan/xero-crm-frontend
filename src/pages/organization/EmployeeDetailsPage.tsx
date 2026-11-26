import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Mail, Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/dashboard/Panel';
import { SelectField } from '@/components/common/FormField';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { UserFormDialog } from './UserFormDialog';
import { usersApi, rbacApi, teamsApi, departmentsApi, USER_STATUSES, type UserStatus } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';

export function EmployeeDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('users:write');
  const canDelete = hasPermission('users:delete');
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const user = useQuery({ queryKey: ['users', id], queryFn: () => usersApi.get(id), enabled: Boolean(id) });
  const roles = useQuery({ queryKey: ['roles', 'options'], queryFn: () => rbacApi.roles({ limit: 100 }), enabled: (editing || hasPermission('users:write')) && hasPermission('roles:read') });
  const teams = useQuery({ queryKey: ['teams', 'options'], queryFn: () => teamsApi.list({ limit: 100 }), enabled: (editing || hasPermission('users:write')) && hasPermission('teams:read') });
  const departments = useQuery({ queryKey: ['departments', 'options'], queryFn: () => departmentsApi.list({ limit: 100 }), enabled: editing && hasPermission('departments:read') });

  const record = user.data?.data;
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['users', id] });
    void queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  const mutate = async (action: () => Promise<unknown>, message: string) => {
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
      await usersApi.remove(record.id);
      toast.success('Employee deleted.');
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      navigate('/employees', { replace: true });
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (user.isPending) return <div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-64 w-full rounded-lg" /></div>;
  if (user.isError || !record) {
    return <ErrorState message={user.error ? toMessage(user.error) : 'Employee not found.'} onRetry={() => void user.refetch()} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/employees')} aria-label="Back to employees"><ArrowLeft className="h-5 w-5" /></Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-semibold tracking-tight">{record.firstName} {record.lastName}</h2>
              <Badge variant={record.status === 'ACTIVE' ? 'success' : record.status === 'SUSPENDED' ? 'destructive' : 'warning'}>
                {record.status.toLowerCase()}
              </Badge>
              {record.twoFactorEnabled && <Badge variant="default"><ShieldCheck className="mr-1 h-3 w-3" />2FA</Badge>}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><Mail className="h-3.5 w-3.5" />{record.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite && <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit</Button>}
          {canDelete && <Button variant="destructive" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /> Delete</Button>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Account information</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Info label="Phone" value={record.phone || '—'} />
            <Info label="Department" value={departments.data?.data.find((item) => item.id === record.departmentId)?.name || '—'} />
            <Info label="Email verified" value={record.emailVerifiedAt ? formatDate(record.emailVerifiedAt) : 'Not verified'} />
            <Info label="Last login" value={record.lastLoginAt ? formatDate(record.lastLoginAt) : 'Never'} />
            <Info label="Created" value={formatDate(record.createdAt)} />
            <Info label="Updated" value={formatDate(record.updatedAt)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Access management</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {canWrite && (
              <>
                <div>
                  <p className="text-sm font-medium">Account status</p>
                  <div className="mt-1.5">
                    <SelectField
                      value={record.status}
                      onChange={(value) => void mutate(() => usersApi.setStatus(record.id, value as UserStatus), 'Status updated.')}
                      options={USER_STATUSES.map((status) => ({ value: status, label: status.toLowerCase() }))}
                      placeholder="Select status"
                    />
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium">Roles</p>
                  <div className="mt-1.5">
                    <SelectField
                      value={record.roles[0]?.id ?? ''}
                      onChange={(value) => void mutate(() => usersApi.assignRoles(record.id, value ? [value] : []), 'Roles updated.')}
                      options={(roles.data?.data ?? []).map((role) => ({ value: role.id, label: role.name }))}
                      placeholder="No roles"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">Replaces all role assignments. Administrator roles require admin access.</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Teams</p>
                  <div className="mt-1.5">
                    <SelectField
                      value={record.teamMemberships[0]?.teamId ?? ''}
                      onChange={(value) => void mutate(() => usersApi.assignTeams(record.id, value ? [value] : []), 'Teams updated.')}
                      options={(teams.data?.data ?? []).map((team) => ({ value: team.id, label: team.name }))}
                      placeholder="No teams"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">Replaces all team memberships.</p>
                </div>
              </>
            )}
            {!canWrite && <p className="text-sm text-muted-foreground">You do not have permission to change access settings.</p>}
            <div className="flex flex-wrap gap-1">
              {record.roles.map((role) => <Badge key={role.id} variant="secondary">{role.name}</Badge>)}
            </div>
            <div className={cn('text-xs text-muted-foreground')}>
              {record.teamMemberships.length ? record.teamMemberships.map((item) => item.team.name).join(', ') : 'No team memberships'}
            </div>
          </CardContent>
        </Card>
      </div>

      <UserFormDialog
        open={editing}
        onOpenChange={setEditing}
        user={record}
        roles={(roles.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        teams={(teams.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        departments={(departments.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete employee?"
        description="This user will lose access and the account will be permanently removed."
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="truncate text-sm">{value}</p>
    </div>
  );
}
