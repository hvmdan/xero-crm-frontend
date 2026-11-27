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
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField, SelectField } from '@/components/common/FormField';
import { contactsApi, type Contact, type ContactPayload } from '@/lib/api/customers';
import { toMessage } from '@/lib/api/client';

const schema = z.object({
  customerId: z.string().min(1, 'Select the associated customer.'),
  firstName: z.string().trim().min(1, 'First name is required.').max(120),
  lastName: z.string().trim().max(120).optional().or(z.literal('')),
  email: z.union([z.string().email('Enter a valid email address.'), z.literal('')]).optional(),
  phone: z.string().trim().optional().or(z.literal('')),
  jobTitle: z.string().trim().optional().or(z.literal('')),
  notes: z.string().optional(),
  isPrimary: z.boolean().optional(),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact | null;
  defaultCustomerId?: string;
  customers: Array<{ value: string; label: string }>;
  onSaved: () => void;
}

export function ContactFormDialog({
  open,
  onOpenChange,
  contact,
  defaultCustomerId,
  customers,
  onSaved,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const { hasPermission } = useAuth();
  const custom = useCustomFields({
    entity: 'CONTACT',
    recordId: contact?.id ?? createdId ?? undefined,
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
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { customerId: defaultCustomerId ?? '', firstName: '', isPrimary: false },
  });

  useEffect(() => {
    if (!open) return;
    setCreatedId(null);
    reset(
      contact
        ? {
            customerId: contact.customerId,
            firstName: contact.firstName,
            lastName: contact.lastName ?? '',
            email: contact.email ?? '',
            phone: contact.phone ?? '',
            jobTitle: contact.jobTitle ?? '',
            notes: contact.notes ?? '',
            isPrimary: contact.isPrimary,
          }
        : {
            customerId: defaultCustomerId ?? '',
            firstName: '',
            isPrimary: false,
          },
    );
  }, [contact, defaultCustomerId, open, reset]);

  const onSubmit = async (values: FormValues) => {
    const clean = (value?: string) => (value ? value : undefined);
    const payload: ContactPayload = {
      customerId: values.customerId,
      firstName: values.firstName,
      lastName: clean(values.lastName),
      email: clean(values.email),
      phone: clean(values.phone),
      jobTitle: clean(values.jobTitle),
      notes: clean(values.notes),
      isPrimary: values.isPrimary ?? false,
    };
    if (!custom.validate()) {
      toast.error('Fix the highlighted custom fields.');
      return;
    }
    setBusy(true);
    try {
      const existingId = contact?.id ?? createdId;
      const result = existingId
        ? await contactsApi.updateContact(existingId, payload)
        : await contactsApi.createContact(payload);
      const recordId = result.data.id;
      setCreatedId(recordId);
      await custom.save('CONTACT', recordId);
      toast.success(contact ? 'Contact updated.' : 'Contact created.');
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
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{contact ? 'Edit contact' : 'New contact'}</DialogTitle>
          <DialogDescription>Contacts are linked to a customer in your workspace.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
          <FormField label="Customer" error={errors.customerId?.message} className="sm:col-span-2">
            <SelectField
              value={watch('customerId') ?? ''}
              onChange={(value) => setValue('customerId', value)}
              options={customers}
              placeholder="Select customer"
            />
          </FormField>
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
          <FormField label="Job title" error={errors.jobTitle?.message}>
            <Input {...register('jobTitle')} />
          </FormField>
          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" {...register('isPrimary')} className="h-4 w-4 rounded border-input accent-violet-600" />
              Primary contact
            </label>
          </div>
          <FormField label="Notes" error={errors.notes?.message} className="sm:col-span-2">
            <Textarea rows={3} {...register('notes')} />
          </FormField>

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
              {contact ? 'Save changes' : 'Create contact'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
