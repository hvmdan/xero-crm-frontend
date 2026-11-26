import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Network } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/dashboard/Panel';
import { departmentsApi } from '@/lib/api/organization';
import { usersApi } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';

export function DepartmentDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const department = useQuery({ queryKey: ['departments', id], queryFn: () => departmentsApi.get(id), enabled: Boolean(id) });
  const employees = useQuery({
    queryKey: ['users', 'department', id],
    queryFn: () => usersApi.list({ departmentId: id, limit: 100 }),
    enabled: Boolean(id) && hasPermission('users:read'),
  });

  if (department.isPending) return <div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-56 w-full rounded-lg" /></div>;
  if (department.isError || !department.data?.data) {
    return <ErrorState message={department.error ? toMessage(department.error) : 'Department not found.'} onRetry={() => void department.refetch()} />;
  }
  const record = department.data.data;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/departments')} aria-label="Back to departments"><ArrowLeft className="h-5 w-5" /></Button>
        <div><h2 className="text-2xl font-semibold tracking-tight">{record.name}</h2><p className="mt-1 text-sm text-muted-foreground">{record.description || 'No description provided.'}</p></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><Network className="h-4 w-4" /> Structure</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p><span className="text-muted-foreground">Parent:</span> {record.parent?.name ?? 'None'}</p>
            <div>
              <p className="text-muted-foreground">Child departments</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {record.children?.length ? record.children.map((child) => (
                  <button key={child.id} type="button" onClick={() => navigate(`/departments/${child.id}`)}>
                    <Badge variant="secondary">{child.name}</Badge>
                  </button>
                )) : <span className="text-muted-foreground">None</span>}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Manager assignment is stored in the schema but not exposed by the current API.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Employees ({employees.data?.meta?.total ?? 0})</CardTitle></CardHeader>
          <CardContent>
            {!hasPermission('users:read') ? <EmptyState message="You do not have permission to view employees." />
              : employees.data?.data.length ? (
                <ul className="space-y-2">
                  {employees.data.data.map((user) => (
                    <li key={user.id} className="flex items-center justify-between rounded-lg border border-border/60 p-2.5 text-sm">
                      <button type="button" className="truncate font-medium hover:underline" onClick={() => navigate(`/employees/${user.id}`)}>{user.firstName} {user.lastName}</button>
                      <Badge variant="secondary">{user.roles[0]?.name ?? user.status.toLowerCase()}</Badge>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState message="No employees assigned to this department." />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
