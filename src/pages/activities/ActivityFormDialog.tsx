import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField, SelectField } from '@/components/common/FormField';
import { activitiesApi, ACTIVITY_TYPES, type Activity, type ActivityPayload } from '@/lib/api/work';
import type { Option } from '@/lib/api/options';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';

const schema = z.object({
  type: z.enum(ACTIVITY_TYPES),
  subject: z.string().trim().max(200).optional(),
  body: z.string().trim().optional(),
  occurredAt: z.string().optional(),
  customerId: z.string().optional(),
  contactId: z.string().optional(),
  leadId: z.string().optional(),
  dealId: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activity?: Activity | null;
  customers: Option[];
  contacts: Option[];
  leads: Option[];
  deals: Option[];
  onSaved: () => void;
}

function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function ActivityFormDialog({
  open,
  onOpenChange,
  activity,
  customers,
  contacts,
  leads,
  deals,
  onSaved,
}: Props) {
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
    defaultValues: { type: 'CALL', occurredAt: toLocalInput(new Date().toISOString()) },
  });

  useEffect(() => {
    if (!open) return;
    reset(
      activity
        ? {
            type: activity.type,
            subject: activity.subject ?? '',
            body: activity.body ?? '',
            occurredAt: toLocalInput(activity.occurredAt),
          }
        : {
            type: 'CALL',
            occurredAt: toLocalInput(new Date().toISOString()),
          },
    );
  }, [activity, open, reset]);

  const onSubmit = async (values: FormValues) => {
    const clean = (value?: string) => (value ? value : undefined);
    const payload: ActivityPayload = {
      type: values.type,
      subject: clean(values.subject),
      body: clean(values.body),
      occurredAt: values.occurredAt ? new Date(values.occurredAt).toISOString() : undefined,
      ...(!activity
        ? {
            customerId: clean(values.customerId),
            contactId: clean(values.contactId),
            leadId: clean(values.leadId),
            dealId: clean(values.dealId),
          }
        : {}),
    };
    setBusy(true);
    try {
      if (activity) {
        await activitiesApi.update(activity.id, payload);
        toast.success('Activity updated.');
      } else {
        await activitiesApi.create(payload);
        toast.success('Activity recorded.');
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
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{activity ? 'Edit activity' : 'Record activity'}</DialogTitle>
          <DialogDescription>Activities are historical records with an occurrence date.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
          <FormField label="Type" error={errors.type?.message}>
            <SelectField
              value={watch('type') ?? 'CALL'}
              onChange={(value) => setValue('type', value as FormValues['type'])}
              options={ACTIVITY_TYPES.map((type) => ({ value: type, label: formatSource(type) }))}
              placeholder="Select type"
            />
          </FormField>
          <FormField label="Occurred at" error={errors.occurredAt?.message}>
            <Input type="datetime-local" {...register('occurredAt')} />
          </FormField>
          <FormField label="Subject" error={errors.subject?.message} className="sm:col-span-2">
            <Input {...register('subject')} placeholder="e.g. Discovery call" />
          </FormField>
          <FormField label="Notes" error={errors.body?.message} className="sm:col-span-2">
            <Textarea rows={3} {...register('body')} />
          </FormField>

          {!activity ? (
            <>
              <FormField label="Customer">
                <SelectField
                  value={watch('customerId') ?? ''}
                  onChange={(value) => setValue('customerId', value)}
                  options={customers}
                  placeholder="No customer"
                />
              </FormField>
              <FormField label="Contact">
                <SelectField
                  value={watch('contactId') ?? ''}
                  onChange={(value) => setValue('contactId', value)}
                  options={contacts}
                  placeholder="No contact"
                />
              </FormField>
              <FormField label="Lead">
                <SelectField
                  value={watch('leadId') ?? ''}
                  onChange={(value) => setValue('leadId', value)}
                  options={leads}
                  placeholder="No lead"
                />
              </FormField>
              <FormField label="Deal">
                <SelectField
                  value={watch('dealId') ?? ''}
                  onChange={(value) => setValue('dealId', value)}
                  options={deals}
                  placeholder="No deal"
                />
              </FormField>
            </>
          ) : (
            <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground sm:col-span-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              The backend does not allow changing related records when editing an activity.
            </div>
          )}

          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner />}
              {activity ? 'Save changes' : 'Record activity'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
