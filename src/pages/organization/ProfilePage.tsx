import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MailCheck, Pencil, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { authApi } from '@/lib/api/auth';
import { usersApi } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/dashboard/Panel';
import { FormField } from '@/components/common/FormField';
import { formatDate } from '@/lib/utils';

const schema = z.object({
  firstName: z.string().trim().min(1, 'First name is required.'),
  lastName: z.string().trim().min(1, 'Last name is required.'),
  phone: z.string().trim().optional(),
  avatarUrl: z.string().trim().optional(),
});
type FormValues = z.infer<typeof schema>;

export function ProfilePage() {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const profile = useQuery({ queryKey: ['profile'], queryFn: () => authApi.profile() });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    const data = profile.data?.data;
    if (data) reset({ firstName: data.firstName, lastName: data.lastName, phone: data.phone ?? '', avatarUrl: data.avatarUrl ?? '' });
  }, [profile.data, reset]);

  const submit = async (values: FormValues) => {
    setBusy(true);
    try {
      await usersApi.updateProfile({
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone || undefined,
        avatarUrl: values.avatarUrl || undefined,
      });
      await refreshUser();
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Profile updated.');
      setEditing(false);
    } catch (error) { toast.error(toMessage(error)); }
    finally { setBusy(false); }
  };

  if (profile.isPending) return <div className="space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-80 w-full rounded-lg" /></div>;
  if (profile.isError || !profile.data?.data) return <ErrorState message={profile.error ? toMessage(profile.error) : 'Profile not found.'} onRetry={() => void profile.refetch()} />;

  const user = profile.data.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">User profile</h2>
          <p className="mt-1 text-sm text-muted-foreground">Your personal information and workspace access.</p>
        </div>
        <Button variant={editing ? 'outline' : 'default'} onClick={() => setEditing((value) => !value)}>
          <Pencil className="h-4 w-4" /> {editing ? 'Cancel' : 'Edit profile'}
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader><CardTitle className="text-sm">Personal information</CardTitle></CardHeader>
          <CardContent>
            {editing ? (
              <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2">
                <FormField label="First name" error={errors.firstName?.message}><Input {...register('firstName')} /></FormField>
                <FormField label="Last name" error={errors.lastName?.message}><Input {...register('lastName')} /></FormField>
                <FormField label="Phone" error={errors.phone?.message}><Input {...register('phone')} /></FormField>
                <FormField label="Avatar URL" error={errors.avatarUrl?.message}><Input {...register('avatarUrl')} /></FormField>
                <div className="sm:col-span-2"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button></div>
              </form>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Detail label="First name" value={user.firstName} />
                <Detail label="Last name" value={user.lastName} />
                <Detail label="Email" value={user.email} />
                <Detail label="Phone" value={user.phone || '—'} />
                <Detail label="Status" value={user.status.toLowerCase()} />
                <Detail label="Last login" value={user.lastLoginAt ? formatDate(user.lastLoginAt) : 'Never'} />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Account & access</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Email verification</p>
              <div className="mt-1 flex items-center gap-2">
                {user.emailVerifiedAt ? <Badge variant="success"><MailCheck className="mr-1 h-3 w-3" /> Verified</Badge> : <Badge variant="warning">Not verified</Badge>}
                {!user.emailVerifiedAt && (
                  <Button variant="link" className="h-auto p-0 text-xs" onClick={async () => {
                    try { await authApi.resendVerification(); toast.success('Verification email sent.'); }
                    catch (error) { toast.error(toMessage(error)); }
                  }}>Resend email</Button>
                )}
              </div>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Two-factor authentication</p>
              <div className="mt-1">
                {user.twoFactorEnabled ? <Badge variant="success"><ShieldCheck className="mr-1 h-3 w-3" /> Enabled</Badge> : <Badge variant="secondary">Disabled</Badge>}
              </div>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Roles</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {user.roles.map((role) => <Badge key={role} variant="secondary">{role}</Badge>)}
              </div>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Permissions ({user.permissions.length})</p>
              <div className="mt-2 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto scrollbar-thin">
                {user.permissions.map((permission) => <Badge key={permission} variant="outline" className="text-[10px]">{permission}</Badge>)}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p><p className="truncate text-sm">{value}</p></div>;
}
