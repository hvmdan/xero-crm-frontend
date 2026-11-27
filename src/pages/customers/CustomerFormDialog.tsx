import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { CustomFieldsSection } from '@/components/custom-fields/CustomFieldsSection';
import { useCustomFields } from '@/components/custom-fields/useCustomFields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField, SelectField } from '@/components/common/FormField';
import { customersApi, type Customer, type CustomerPayload } from '@/lib/api/customers';
import type { TagRecord, TeamOption, UserOption } from '@/lib/api/associations';
import { toMessage } from '@/lib/api/client';
import { cn } from '@/lib/utils';

const schema = z.object({
  type: z.enum(['COMPANY', 'INDIVIDUAL']),
  companyName: z.string().trim().max(200).optional().or(z.literal('')),
  firstName: z.string().trim().min(1, 'First name is required.').max(120),
  lastName: z.string().trim().max(120).optional().or(z.literal('')),
  email: z.union([z.string().email('Enter a valid email address.'), z.literal('')]).optional(),
  phone: z.string().trim().optional().or(z.literal('')),
  website: z.string().trim().optional().or(z.literal('')),
  industry: z.string().trim().optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
  source: z.string().trim().optional().or(z.literal('')),
  ownerId: z.string().optional(),
  teamId: z.string().optional(),
  tagIds: z.array(z.string()).optional(),
});

type FormValues = z.infer<typeof schema>;

const emptyValues: FormValues = {
  type: 'COMPANY',
  firstName: '',
  status: 'ACTIVE',
  tagIds: [],
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: Customer | null;
  users: UserOption[];
  teams: TeamOption[];
  tags: TagRecord[];
  onSaved: () => void;
}

export function CustomerFormDialog({ open, onOpenChange, customer, users, teams, tags, onSaved }: Props) {
  const [busy, setBusy] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const { hasPermission } = useAuth();
  const custom = useCustomFields({
    entity: 'CUSTOMER',
    recordId: customer?.id ?? createdId ?? undefined,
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
      customer
        ? {
            type: customer.type,
            companyName: customer.companyName ?? '',
            firstName: customer.firstName,
            lastName: customer.lastName ?? '',
            email: customer.email ?? '',
            phone: customer.phone ?? '',
            website: customer.website ?? '',
            industry: customer.industry ?? '',
            status: customer.status,
            source: customer.source ?? '',
            ownerId: customer.ownerId ?? '',
            teamId: customer.teamId ?? '',
            tagIds: customer.tags.map((tag) => tag.id),
          }
        : emptyValues,
    );
  }, [customer, open, reset]);

  const onSubmit = async (values: FormValues) => {
    const clean = (value?: string) => (value ? value : undefined);
    const payload: CustomerPayload = {
      type: values.type,
      firstName: values.firstName,
      companyName: clean(values.companyName),
      lastName: clean(values.lastName),
      email: clean(values.email),
      phone: clean(values.phone),
      website: clean(values.website),
      industry: clean(values.industry),
      status: values.status,
      source: clean(values.source),
      ownerId: clean(values.ownerId),
      teamId: clean(values.teamId),
      tagIds: values.tagIds,
    };
    if (!custom.validate()) {
      toast.error('Fix the highlighted custom fields.');
      return;
    }
    setBusy(true);
    try {
      const existingId = customer?.id ?? createdId;
      const result = existingId
        ? await customersApi.update(existingId, payload)
        : await customersApi.create(payload);
      const recordId = result.data.id;
      setCreatedId(recordId);
      await custom.save('CUSTOMER', recordId);
      toast.success(customer ? 'Customer updated.' : 'Customer created.');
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
          <DialogTitle>{customer ? 'Edit customer' : 'New customer'}</DialogTitle>
          <DialogDescription>
            Customer records are saved to your tenant through the CRM API.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
          <FormField label="Type" error={errors.type?.message}>
            <SelectField
              value={watch('type')}
              onChange={(value) => setValue('type', value as FormValues['type'])}
              options={[
                { value: 'COMPANY', label: 'Company' },
                { value: 'INDIVIDUAL', label: 'Individual' },
              ]}
              placeholder="Select type"
            />
          </FormField>
          <FormField label="Status" error={errors.status?.message}>
            <SelectField
              value={watch('status') ?? ''}
              onChange={(value) => setValue('status', value as FormValues['status'])}
              options={[
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
              placeholder="Select status"
            />
          </FormField>
          <FormField label="Company name" error={errors.companyName?.message}>
            <Input placeholder="Acme Inc." {...register('companyName')} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="First name" error={errors.firstName?.message}>
              <Input {...register('firstName')} />
            </FormField>
            <FormField label="Last name" error={errors.lastName?.message}>
              <Input {...register('lastName')} />
            </FormField>
          </div>
          <FormField label="Email" error={errors.email?.message}>
            <Input type="email" {...register('email')} />
          </FormField>
          <FormField label="Phone" error={errors.phone?.message}>
            <Input {...register('phone')} />
          </FormField>
          <FormField label="Website" error={errors.website?.message}>
            <Input placeholder="https://example.com" {...register('website')} />
          </FormField>
          <FormField label="Industry" error={errors.industry?.message}>
            <Input {...register('industry')} />
          </FormField>
          <FormField label="Source" error={errors.source?.message}>
            <Input placeholder="Referral, website…" {...register('source')} />
          </FormField>
          <FormField label="Owner" error={errors.ownerId?.message}>
            <SelectField
              value={watch('ownerId') ?? ''}
              onChange={(value) => setValue('ownerId', value)}
              options={users.map((user) => ({
                value: user.id,
                label: `${user.firstName} ${user.lastName}`,
              }))}
              placeholder="Unassigned"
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
              {customer ? 'Save changes' : 'Create customer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
