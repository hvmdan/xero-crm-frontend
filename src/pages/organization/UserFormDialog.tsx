import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField, SelectField } from '@/components/common/FormField';
import { usersApi, USER_STATUSES, type UserRecord } from '@/lib/api/organization';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { cn } from '@/lib/utils';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().optional(),
  firstName: z.string().trim().min(1, 'First name is required.'),
  lastName: z.string().trim().min(1, 'Last name is required.'),
  phone: z.string().trim().optional(),
  departmentId: z.string().optional(),
  roleIds: z.array(z.string()).optional(),
  teamIds: z.array(z.string()).optional(),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: UserRecord | null;
  roles: Array<{ value: string; label: string }>;
  teams: Array<{ value: string; label: string }>;
  departments: Array<{ value: string; label: string }>;
  onSaved: () => void;
}

export function UserFormDialog({ open, onOpenChange, user, roles, teams, departments, onSaved }: Props) {
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', firstName: '', lastName: '', roleIds: [], teamIds: [] },
  });
  const selectedRoles = watch('roleIds') ?? [];
  const selectedTeams = watch('teamIds') ?? [];

  useEffect(() => {
    if (!open) return;
    reset(
      user
        ? {
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            phone: user.phone ?? '',
            departmentId: user.departmentId ?? '',
            roleIds: user.roles.map((role) => role.id),
            teamIds: user.teamMemberships.map((membership) => membership.teamId),
          }
        : { email: '', firstName: '', lastName: '', roleIds: [], teamIds: [] },
    );
  }, [user, open, reset]);

  const onSubmit = async (values: FormValues) => {
    const clean = (value?: string) => (value ? value : undefined);
    setBusy(true);
    try {
      if (user) {
        await usersApi.update(user.id, {
          email: values.email,
          firstName: values.firstName,
          lastName: values.lastName,
          phone: clean(values.phone),
          departmentId: clean(values.departmentId),
          roleIds: values.roleIds,
          teamIds: values.teamIds,
        });
        toast.success('Employee updated.');
      } else {
        if (!values.password || values.password.length < 8) {
          toast.error('A password of at least 8 characters is required.');
          return;
        }
        await usersApi.create({
          email: values.email,
          password: values.password,
          firstName: values.firstName,
          lastName: values.lastName,
          phone: clean(values.phone),
          departmentId: clean(values.departmentId),
          roleIds: values.roleIds,
          teamIds: values.teamIds,
        });
        toast.success('Employee created and verification email sent.');
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{user ? 'Edit employee' : 'New employee'}</DialogTitle>
          <DialogDescription>
            Privileged role assignment is enforced by the backend and requires administrator access.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
          <FormField label="Email" error={errors.email?.message}>
            <Input type="email" {...register('email')} />
          </FormField>
          {!user && (
            <FormField label="Initial password" hint="At least 8 characters with upper, lower case and a number.">
              <Input type="password" {...register('password')} />
            </FormField>
          )}
          <FormField label="First name" error={errors.firstName?.message}>
            <Input {...register('firstName')} />
          </FormField>
          <FormField label="Last name" error={errors.lastName?.message}>
            <Input {...register('lastName')} />
          </FormField>
          <FormField label="Phone" error={errors.phone?.message}>
            <Input {...register('phone')} />
          </FormField>
          <FormField label="Department" error={errors.departmentId?.message}>
            <SelectField
              value={watch('departmentId') ?? ''}
              onChange={(value) => setValue('departmentId', value)}
              options={departments}
              placeholder="No department"
            />
          </FormField>
          <div className="sm:col-span-2">
            <p className="text-sm font-medium">Roles</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {roles.map((role) => {
                const selected = selectedRoles.includes(role.value);
                return (
                  <button
                    key={role.value}
                    type="button"
                    onClick={() =>
                      setValue(
                        'roleIds',
                        selected ? selectedRoles.filter((id) => id !== role.value) : [...selectedRoles, role.value],
                      )
                    }
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                      selected
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-muted-foreground hover:border-primary/50',
                    )}
                  >
                    {role.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="sm:col-span-2">
            <p className="text-sm font-medium">Teams</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {teams.map((team) => {
                const selected = selectedTeams.includes(team.value);
                return (
                  <button
                    key={team.value}
                    type="button"
                    onClick={() =>
                      setValue(
                        'teamIds',
                        selected ? selectedTeams.filter((id) => id !== team.value) : [...selectedTeams, team.value],
                      )
                    }
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                      selected
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-muted-foreground hover:border-primary/50',
                    )}
                  >
                    {team.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground sm:col-span-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            Status is managed from the employee detail page. Password changes use the Security Settings page.
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner />}
              {user ? 'Save changes' : 'Create employee'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const USER_STATUS_LABELS = Object.fromEntries(USER_STATUSES.map((status) => [status, formatSource(status)]));
