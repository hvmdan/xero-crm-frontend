import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState, EmptyState } from '@/components/dashboard/Panel';
import { SelectField } from '@/components/common/FormField';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { teamsApi, TEAM_ROLES, type TeamRole } from '@/lib/api/organization';
import { optionsApi } from '@/lib/api/options';
import { toMessage } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';

export function TeamDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('teams:write');
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<TeamRole>('MEMBER');
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const team = useQuery({ queryKey: ['teams', id], queryFn: () => teamsApi.get(id), enabled: Boolean(id) });
  const users = useQuery({ queryKey: ['users', 'options'], queryFn: () => optionsApi.users(), enabled: canWrite && hasPermission('users:read') });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['teams', id] });
    void queryClient.invalidateQueries({ queryKey: ['teams'] });
  };

  if (team.isPending) return <div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-64 w-full rounded-lg" /></div>;
  if (team.isError || !team.data?.data) {
    return <ErrorState message={team.error ? toMessage(team.error) : 'Team not found.'} onRetry={() => void team.refetch()} />;
  }
  const record = team.data.data;

  const addMember = async () => {
    if (!userId) return;
    setBusy(true);
    try {
      await teamsApi.addMember(id, userId, role);
      toast.success('Member added.');
      setUserId('');
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const removeMember = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await teamsApi.removeMember(id, removing.id);
      toast.success('Member removed.');
      setRemoving(null);
      refresh();
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  const available = (users.data?.data ?? []).filter(
    (user) => !record.members?.some((member) => member.user.id === user.id),
  );

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/teams')} aria-label="Back to teams"><ArrowLeft className="h-5 w-5" /></Button>
        <div><h2 className="text-2xl font-semibold tracking-tight">{record.name}</h2><p className="mt-1 text-sm text-muted-foreground">{record.description || 'No description provided.'}</p></div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm">Members ({record.members?.length ?? 0})</CardTitle>
          {canWrite && <Badge variant="secondary">{record._count?.customers ?? 0} customers · {record._count?.deals ?? 0} deals</Badge>}
        </CardHeader>
        <CardContent>
          {canWrite && (
            <div className="mb-5 grid gap-3 rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-[1fr_160px_auto]">
              <SelectField value={userId} onChange={setUserId} options={available.map((user) => ({ value: user.id, label: `${user.firstName} ${user.lastName} · ${user.email}` }))} placeholder="Select employee" />
              <SelectField value={role} onChange={(value) => setRole(value as TeamRole)} options={TEAM_ROLES.map((item) => ({ value: item, label: item.toLowerCase() }))} placeholder="Role" />
              <Button onClick={() => void addMember()} disabled={!userId || busy}><Plus className="h-4 w-4" /> Add</Button>
            </div>
          )}
          {record.members?.length ? (
            <ul className="space-y-2">
              {record.members.map((member) => (
                <li key={member.user.id} className="flex items-center gap-3 rounded-lg border border-border/60 p-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound className="h-4 w-4" /></div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{member.user.firstName} {member.user.lastName}</p>
                    <p className="truncate text-xs text-muted-foreground">{member.user.email} · joined {formatDate(member.joinedAt)}</p>
                  </div>
                  <Badge variant={member.role === 'LEAD' ? 'default' : 'secondary'}>{member.role.toLowerCase()}</Badge>
                  {canWrite && (
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setRemoving({ id: member.user.id, name: `${member.user.firstName} ${member.user.lastName}` })} aria-label="Remove member">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : <EmptyState message="No members yet. Add an employee to this team." />}
        </CardContent>
      </Card>

      <ConfirmDialog open={Boolean(removing)} onOpenChange={(open) => !open && setRemoving(null)} title="Remove member?" description={`${removing?.name} will be removed from this team.`} confirmLabel="Remove" busy={busy} onConfirm={() => void removeMember()} />
    </div>
  );
}
