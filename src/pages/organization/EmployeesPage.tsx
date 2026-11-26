import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SelectField } from '@/components/common/FormField';
import { DataTable, type Column } from '@/components/common/DataTable';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { UserFormDialog } from './UserFormDialog';
import { usersApi, rbacApi, teamsApi, departmentsApi, USER_STATUSES, type UserRecord, type UserListQuery } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { formatDate } from '@/lib/utils';

export function EmployeesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('users:write');
  const canDelete = hasPermission('users:delete');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [role, setRole] = useState('');
  const [teamId, setTeamId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [editing, setEditing] = useState<UserRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<UserRecord | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query: UserListQuery = {
    page,
    limit,
    sortBy,
    sortOrder,
    search: debouncedSearch || undefined,
    status: (status || undefined) as UserListQuery['status'],
    role: role || undefined,
    teamId: teamId || undefined,
    departmentId: departmentId || undefined,
  };
  const key = JSON.stringify(query);

  const list = useQuery({ queryKey: ['users', key], queryFn: () => usersApi.list(query) });
  const roles = useQuery({ queryKey: ['roles', 'options'], queryFn: () => rbacApi.roles({ limit: 100 }), enabled: hasPermission('roles:read') });
  const teams = useQuery({ queryKey: ['teams', 'options'], queryFn: () => teamsApi.list({ limit: 100 }), enabled: hasPermission('teams:read') });
  const departments = useQuery({
    queryKey: ['departments', 'options'],
    queryFn: () => departmentsApi.list({ limit: 100 }),
    enabled: hasPermission('departments:read'),
  });

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['users'] });

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await usersApi.remove(deleting.id);
      toast.success('Employee deleted.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<UserRecord>[] = [
    {
      key: 'firstName',
      header: 'Employee',
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.firstName} {row.lastName}</p>
          <p className="truncate text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => (
        <Badge variant={row.status === 'ACTIVE' ? 'success' : row.status === 'SUSPENDED' ? 'destructive' : 'warning'}>
          {row.status.toLowerCase()}
        </Badge>
      ),
    },
    {
      key: 'roles',
      header: 'Roles',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.roles.length ? row.roles.map((role) => (
            <Badge key={role.id} variant="secondary">{role.name}</Badge>
          )) : <span className="text-muted-foreground">—</span>}
        </div>
      ),
    },
    {
      key: 'teams',
      header: 'Teams',
      render: (row) => row.teamMemberships.length ? (
        <span className="truncate text-muted-foreground">{row.teamMemberships.map((item) => item.team.name).join(', ')}</span>
      ) : <span className="text-muted-foreground">—</span>,
    },
    {
      key: 'lastLoginAt',
      header: 'Last login',
      sortable: true,
      render: (row) => <span className="whitespace-nowrap text-xs text-muted-foreground">{row.lastLoginAt ? formatDate(row.lastLoginAt) : '—'}</span>,
    },
    ...(canWrite || canDelete
      ? [
          {
            key: 'actions',
            header: '',
            render: (row: UserRecord) => (
              <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                {canWrite && (
                  <Button variant="ghost" size="sm" onClick={() => { setEditing(row); setFormOpen(true); }}>Edit</Button>
                )}
                {canDelete && (
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setDeleting(row)}>Delete</Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Employees</h2>
          <p className="mt-1 text-sm text-muted-foreground">People with access to this workspace.</p>
        </div>
        {canWrite && (
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus className="h-4 w-4" /> New employee
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search name or email…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <SelectField value={status} onChange={(value) => { setStatus(value); setPage(1); }} options={USER_STATUSES.map((item) => ({ value: item, label: formatSource(item) }))} placeholder="All statuses" />
          <SelectField value={role} onChange={(value) => { setRole(value); setPage(1); }} options={(roles.data?.data ?? []).map((item) => ({ value: item.name, label: item.name }))} placeholder="All roles" />
          <div className="grid grid-cols-2 gap-2 lg:col-span-2">
            <SelectField value={teamId} onChange={(value) => { setTeamId(value); setPage(1); }} options={(teams.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))} placeholder="All teams" />
            <SelectField value={departmentId} onChange={(value) => { setDepartmentId(value); setPage(1); }} options={(departments.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))} placeholder="All departments" />
          </div>
        </div>

        {list.isError ? (
          <div className="p-6 text-center text-sm text-destructive">
            {toMessage(list.error)}
            <Button variant="outline" size="sm" className="ml-3" onClick={() => void list.refetch()}>Retry</Button>
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={list.data?.data ?? []}
            rowKey={(row) => row.id}
            loading={list.isPending}
            emptyMessage="No employees match your filters."
            page={page}
            limit={limit}
            total={list.data?.meta?.total ?? 0}
            onPageChange={setPage}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key) => {
              if (sortBy === key) setSortOrder((current) => (current === 'asc' ? 'desc' : 'asc'));
              else { setSortBy(key); setSortOrder('asc'); }
            }}
            onRowClick={(row) => navigate(`/employees/${row.id}`)}
          />
        )}
      </Card>

      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        user={editing}
        roles={(roles.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        teams={(teams.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        departments={(departments.data?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete employee?"
        description={`${deleting?.firstName} ${deleting?.lastName} will lose access immediately. This cannot be undone.`}
        busy={busy}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
