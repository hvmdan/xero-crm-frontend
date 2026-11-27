import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { CustomFieldsSection } from '@/components/custom-fields/CustomFieldsSection';
import { useCustomFields } from '@/components/custom-fields/useCustomFields';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField, SelectField } from '@/components/common/FormField';
import { leadsApi, LEAD_SOURCES, LEAD_STATUSES, type Lead, type LeadPayload } from '@/lib/api/leads';
import type { CustomerOption } from './types';
import type { TagRecord, TeamOption, UserOption } from '@/lib/api/associations';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';
import { cn } from '@/lib/utils';

const schema = z.object({
  firstName: z.string().trim().min(1, 'First name is required.').max(120),
  lastName: z.string().trim().max(120).optional().or(z.literal('')),
  email: z.union([z.string().email('Enter a valid email address.'), z.literal('')]).optional(),
  phone: z.string().trim().optional().or(z.literal('')),
  company: z.string().trim().optional().or(z.literal('')),
  jobTitle: z.string().trim().optional().or(z.literal('')),
  source: z.enum(LEAD_SOURCES).optional(),
  status: z.enum(LEAD_STATUSES).optional(),
  ownerId: z.string().optional(),
  teamId: z.string().optional(),
  customerId: z.string().optional(),
  tagIds: z.array(z.string()).optional(),
});

type FormValues = z.infer<typeof schema>;

const emptyValues: FormValues = { firstName: '', source: 'OTHER', status: 'NEW', tagIds: [] };

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead?: Lead | null;
  users: UserOption[];
  teams: TeamOption[];
  customers: CustomerOption[];
  tags: TagRecord[];
  onSaved: () => void;
}

export function LeadFormDialog({
  open,
  onOpenChange,
  lead,
  users,
  teams,
  customers,
  tags,
  onSaved,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const { hasPermission } = useAuth();
  const custom = useCustomFields({
    entity: 'LEAD',
    recordId: lead?.id ?? createdId ?? undefined,
    open,
    canWrite: hasPermission('settings:write'),
  });
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: emptyValues });
  const selectedTags = watch('tagIds') ?? [];

  useEffect(() => {
    if (!open) return;
    setCreatedId(null);
    reset(
      lead
        ? {
            firstName: lead.firstName,
            lastName: lead.lastName ?? '',
            email: lead.email ?? '',
            phone: lead.phone ?? '',
            company: lead.company ?? '',
            jobTitle: lead.jobTitle ?? '',
            source: lead.source,
            status: lead.status,
            ownerId: lead.ownerId ?? '',
            teamId: lead.teamId ?? '',
            customerId: lead.customerId ?? '',
            tagIds: lead.tags.map((tag) => tag.id),
          }
        : emptyValues,
    );
  }, [lead, open, reset]);

  const onSubmit = async (values: FormValues) => {
    const clean = (value?: string) => (value ? value : undefined);
    const payload: LeadPayload = {
      firstName: values.firstName,
      lastName: clean(values.lastName),
      email: clean(values.email),
      phone: clean(values.phone),
      company: clean(values.company),
      jobTitle: clean(values.jobTitle),
      source: values.source,
      status: values.status,
      ownerId: clean(values.ownerId),
      teamId: clean(values.teamId),
      customerId: clean(values.customerId),
      tagIds: values.tagIds,
    };
    if (!custom.validate()) {
      toast.error('Fix the highlighted custom fields.');
      return;
    }
    setBusy(true);
    try {
      const existingId = lead?.id ?? createdId;
      const result = existingId
        ? await leadsApi.update(existingId, payload)
        : await leadsApi.create(payload);
      const recordId = result.data.id;
      setCreatedId(recordId);
      await custom.save('LEAD', recordId);
      toast.success(lead ? 'Lead updated.' : 'Lead created.');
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
          <DialogTitle>{lead ? 'Edit lead' : 'New lead'}</DialogTitle>
          <DialogDescription>Lead details are saved to your tenant through the CRM API.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
          <FormField label="First name" error={errors.firstName?.message}>
            <Input {...register('firstName')} />
          </FormField>
          <FormField label="Last name" error={errors.lastName?.message}>
            <Input {...register('lastName')} />
          </FormField>
          <FormField label="Email" error={errors.email?.message}>
            <Input type="email" {...register('email')} />
          </FormField>
          <FormField label="Phone" error={errors.phone?.message}>
            <Input {...register('phone')} />
          </FormField>
          <FormField label="Company" error={errors.company?.message}>
            <Input {...register('company')} />
          </FormField>
          <FormField label="Job title" error={errors.jobTitle?.message}>
            <Input {...register('jobTitle')} />
          </FormField>
          <FormField label="Source" error={errors.source?.message}>
            <SelectField
              value={watch('source') ?? ''}
              onChange={(value) => setValue('source', value as FormValues['source'])}
              options={LEAD_SOURCES.map((source) => ({ value: source, label: formatSource(source) }))}
              placeholder="Select source"
            />
          </FormField>
          <FormField label="Status" error={errors.status?.message}>
            <SelectField
              value={watch('status') ?? ''}
              onChange={(value) => setValue('status', value as FormValues['status'])}
              options={LEAD_STATUSES.map((status) => ({ value: status, label: formatSource(status) }))}
              placeholder="Select status"
            />
          </FormField>
          <FormField label="Owner" error={errors.ownerId?.message}>
            <SelectField
              value={watch('ownerId') ?? ''}
              onChange={(value) => setValue('ownerId', value)}
              options={users.map((user) => ({ value: user.id, label: `${user.firstName} ${user.lastName}` }))}
              placeholder={lead ? 'Keep current owner' : 'Assign to me (default)'}
            />
          </FormField>
          <FormField label="Team" error={errors.teamId?.message}>
            <SelectField
              value={watch('teamId') ?? ''}
              onChange={(value) => setValue('teamId', value)}
              options={teams.map((team) => ({ value: team.id, label: team.name }))}
              placeholder="No team"
            />
          </FormField>
          <FormField label="Existing customer" error={errors.customerId?.message} className="sm:col-span-2">
            <SelectField
              value={watch('customerId') ?? ''}
              onChange={(value) => setValue('customerId', value)}
              options={customers}
              placeholder="Not linked to a customer"
            />
          </FormField>

          <div className="sm:col-span-2">
            <p className="text-sm font-medium">Tags</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {tags.length === 0 ? (
                <p className="text-xs text-muted-foreground">No tags configured.</p>
              ) : (
                tags.map((tag) => {
                  const selected = selectedTags.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() =>
                        setValue(
                          'tagIds',
                          selected ? selectedTags.filter((id) => id !== tag.id) : [...selectedTags, tag.id],
                        )
                      }
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                        selected
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border text-muted-foreground hover:border-primary/50',
                      )}
                    >
                      {tag.name}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-primary/5 p-3 text-xs text-muted-foreground sm:col-span-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              Scores are calculated by deterministic rules on the backend. New leads scoring 70 or above are
              automatically qualified by the server.
            </span>
          </div>

          <CustomFieldsSection
            fields={custom.fields}
            draft={custom.draft}
            errors={custom.errors}
            disabled={!custom.canWrite}
            onChange={custom.setField}
          />

          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner />}
              {lead ? 'Save changes' : 'Create lead'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
