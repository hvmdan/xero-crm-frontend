import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { CustomFieldsSection } from '@/components/custom-fields/CustomFieldsSection';
import { useCustomFields } from '@/components/custom-fields/useCustomFields';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField, SelectField } from '@/components/common/FormField';
import {
  tasksApi,
  TASK_STATUSES,
  TASK_PRIORITIES,
  REMINDER_CHANNELS,
  type Task,
  type TaskPayload,
} from '@/lib/api/work';
import type { Option } from '@/lib/api/options';
import { toMessage } from '@/lib/api/client';
import { formatSource } from '@/lib/dashboard';

const schema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200),
  description: z.string().trim().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  dueAt: z.string().optional(),
  assigneeId: z.string().optional(),
  customerId: z.string().optional(),
  contactId: z.string().optional(),
  leadId: z.string().optional(),
  dealId: z.string().optional(),
  reminderAt: z.string().optional(),
  reminderChannel: z.enum(REMINDER_CHANNELS).optional(),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: Task | null;
  users: Option[];
  customers: Option[];
  contacts: Option[];
  leads: Option[];
  deals: Option[];
  onSaved: () => void;
}

function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  users,
  customers,
  contacts,
  leads,
  deals,
  onSaved,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const { hasPermission } = useAuth();
  const custom = useCustomFields({
    entity: 'TASK',
    recordId: task?.id ?? createdId ?? undefined,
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
    defaultValues: { title: '', status: 'PENDING', priority: 'MEDIUM', reminderChannel: 'IN_APP' },
  });

  useEffect(() => {
    if (!open) return;
    setCreatedId(null);
    reset(
      task
        ? {
            title: task.title,
            description: task.description ?? '',
            status: task.status,
            priority: task.priority,
            dueAt: toLocalInput(task.dueAt),
            assigneeId: task.assigneeId ?? '',
            customerId: task.customerId ?? '',
            contactId: task.contactId ?? '',
            leadId: task.leadId ?? '',
            dealId: task.dealId ?? '',
          }
        : {
            title: '',
            description: '',
            status: 'PENDING',
            priority: 'MEDIUM',
            reminderChannel: 'IN_APP',
          },
    );
  }, [task, open, reset]);

  const onSubmit = async (values: FormValues) => {
    const clean = (value?: string) => (value ? value : undefined);
    const toIso = (value?: string) => (value ? new Date(value).toISOString() : undefined);
    const payload: TaskPayload = {
      title: values.title,
      description: clean(values.description),
      status: values.status,
      priority: values.priority,
      dueAt: toIso(values.dueAt),
      assigneeId: clean(values.assigneeId),
      customerId: clean(values.customerId),
      contactId: clean(values.contactId),
      leadId: clean(values.leadId),
      dealId: clean(values.dealId),
      ...(!task && values.reminderAt
        ? { reminders: [{ remindAt: toIso(values.reminderAt)!, channel: values.reminderChannel ?? 'IN_APP' }] }
        : {}),
    };
    if (!custom.validate()) {
      toast.error('Fix the highlighted custom fields.');
      return;
    }
    setBusy(true);
    try {
      const existingId = task?.id ?? createdId;
      const result = existingId
        ? await tasksApi.update(existingId, payload)
        : await tasksApi.create(payload);
      const recordId = result.data.id;
      setCreatedId(recordId);
      await custom.save('TASK', recordId);
      toast.success(task ? 'Task updated.' : 'Task created.');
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
          <DialogTitle>{task ? 'Edit task' : 'New task'}</DialogTitle>
          <DialogDescription>Tasks are saved to your tenant through the CRM API.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
          <FormField label="Title" error={errors.title?.message} className="sm:col-span-2">
            <Input {...register('title')} />
          </FormField>
          <FormField label="Description" error={errors.description?.message} className="sm:col-span-2">
            <Textarea rows={3} {...register('description')} />
          </FormField>
          <FormField label="Status" error={errors.status?.message}>
            <SelectField
              value={watch('status') ?? ''}
              onChange={(value) => setValue('status', value as FormValues['status'])}
              options={TASK_STATUSES.map((status) => ({ value: status, label: formatSource(status) }))}
              placeholder="Select status"
            />
          </FormField>
          <FormField label="Priority" error={errors.priority?.message}>
            <SelectField
              value={watch('priority') ?? ''}
              onChange={(value) => setValue('priority', value as FormValues['priority'])}
              options={TASK_PRIORITIES.map((priority) => ({ value: priority, label: formatSource(priority) }))}
              placeholder="Select priority"
            />
          </FormField>
          <FormField label="Due date & time" error={errors.dueAt?.message}>
            <Input type="datetime-local" {...register('dueAt')} />
          </FormField>
          <FormField label="Assignee" error={errors.assigneeId?.message}>
            <SelectField
              value={watch('assigneeId') ?? ''}
              onChange={(value) => setValue('assigneeId', value)}
              options={users}
              placeholder="Unassigned"
            />
          </FormField>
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

          {!task && (
            <div className="grid gap-4 rounded-lg border border-border bg-muted/40 p-3 sm:col-span-2 sm:grid-cols-2">
              <p className="text-sm font-medium sm:col-span-2">Optional reminder</p>
              <FormField label="Remind at" error={errors.reminderAt?.message}>
                <Input type="datetime-local" {...register('reminderAt')} />
              </FormField>
              <FormField label="Channel" error={errors.reminderChannel?.message}>
                <SelectField
                  value={watch('reminderChannel') ?? 'IN_APP'}
                  onChange={(value) => setValue('reminderChannel', value as FormValues['reminderChannel'])}
                  options={REMINDER_CHANNELS.map((channel) => ({ value: channel, label: formatSource(channel) }))}
                  placeholder="Select channel"
                />
              </FormField>
            </div>
          )}
          {task && (
            <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground sm:col-span-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              Reminders are managed separately on the task detail page. Editing a task does not change them.
            </div>
          )}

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
              {task ? 'Save changes' : 'Create task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
