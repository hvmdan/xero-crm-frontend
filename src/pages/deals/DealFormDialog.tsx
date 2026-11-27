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
import { dealsApi, type Deal, type DealPayload } from '@/lib/api/sales';
import type { Pipeline } from '@/lib/api/sales';
import type { CustomerOption } from '@/pages/leads/types';
import type { TagRecord, TeamOption, UserOption } from '@/lib/api/associations';
import { toMessage } from '@/lib/api/client';
import { cn } from '@/lib/utils';

const schema = z.object({
  name: z.string().trim().min(1, 'Deal name is required.').max(200),
  description: z.string().trim().optional(),
  pipelineId: z.string().min(1, 'Select a pipeline.'),
  stageId: z.string().optional(),
  customerId: z.string().optional(),
  leadId: z.string().optional(),
  value: z.string().trim().optional().refine(
    (value) => !value || !Number.isNaN(Number(value)),
    'Enter a valid amount.',
  ),
  currency: z.string().trim().max(3).optional(),
  probability: z.string().trim().optional().refine(
    (value) => !value || (!Number.isNaN(Number(value)) && Number(value) >= 0 && Number(value) <= 100),
    'Use a number between 0 and 100.',
  ),
  expectedCloseDate: z.string().optional(),
  ownerId: z.string().optional(),
  teamId: z.string().optional(),
  tagIds: z.array(z.string()).optional(),
});
type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal | null;
  pipelines: Pipeline[];
  customers: CustomerOption[];
  leads: CustomerOption[];
  users: UserOption[];
  teams: TeamOption[];
  tags: TagRecord[];
  defaultPipelineId?: string;
  onSaved: () => void;
}

export function DealFormDialog({
  open,
  onOpenChange,
  deal,
  pipelines,
  customers,
  leads,
  users,
  teams,
  tags,
  defaultPipelineId,
  onSaved,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const { hasPermission } = useAuth();
  const custom = useCustomFields({
    entity: 'DEAL',
    recordId: deal?.id ?? createdId ?? undefined,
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
    defaultValues: {
      name: '',
      description: '',
      pipelineId: defaultPipelineId ?? pipelines.find((p) => p.isDefault)?.id ?? pipelines[0]?.id ?? '',
      currency: 'USD',
      probability: '',
      tagIds: [],
    },
  });

  const pipelineId = watch('pipelineId');
  const selectedTags = watch('tagIds') ?? [];
  const stages = pipelines.find((pipeline) => pipeline.id === pipelineId)?.stages ?? [];

  useEffect(() => {
    if (!open) return;
    setCreatedId(null);
    reset(
      deal
        ? {
            name: deal.name,
            description: deal.description ?? '',
            pipelineId: deal.pipelineId,
            stageId: deal.stageId,
            customerId: deal.customerId ?? '',
            leadId: deal.leadId ?? '',
            value: String(deal.value ?? ''),
            currency: deal.currency,
            probability: String(deal.probability ?? ''),
            expectedCloseDate: deal.expectedCloseDate ? deal.expectedCloseDate.slice(0, 10) : '',
            ownerId: deal.ownerId ?? '',
            teamId: deal.teamId ?? '',
            tagIds: deal.tags?.map((tag) => tag.id) ?? [],
          }
        : {
            name: '',
            description: '',
            pipelineId: defaultPipelineId ?? pipelines.find((p) => p.isDefault)?.id ?? pipelines[0]?.id ?? '',
            currency: 'USD',
            probability: '',
            tagIds: [],
          },
    );
  }, [deal, defaultPipelineId, open, pipelines, reset]);

  const onSubmit = async (values: FormValues) => {
    const clean = (value?: string) => (value ? value : undefined);
    const payload: DealPayload = {
      name: values.name,
      description: clean(values.description),
      pipelineId: values.pipelineId,
      stageId: clean(values.stageId),
      customerId: clean(values.customerId),
      leadId: clean(values.leadId),
      value: values.value ? Number(values.value) : 0,
      currency: clean(values.currency) ?? 'USD',
      probability: values.probability !== undefined && values.probability !== '' ? Number(values.probability) : undefined,
      expectedCloseDate: clean(values.expectedCloseDate),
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
      const existingId = deal?.id ?? createdId;
      const result = existingId
        ? await dealsApi.update(existingId, payload)
        : await dealsApi.create(payload);
      const recordId = result.data.id;
      setCreatedId(recordId);
      await custom.save('DEAL', recordId);
      toast.success(deal ? 'Deal updated.' : 'Deal created.');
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
          <DialogTitle>{deal ? 'Edit deal' : 'New deal'}</DialogTitle>
          <DialogDescription>Deals are saved to your tenant through the CRM API.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
          <FormField label="Deal name" error={errors.name?.message} className="sm:col-span-2">
            <Input {...register('name')} />
          </FormField>
          <FormField label="Pipeline" error={errors.pipelineId?.message}>
            <SelectField
              value={pipelineId}
              onChange={(value) => {
                setValue('pipelineId', value);
                setValue('stageId', '');
              }}
              options={pipelines.map((pipeline) => ({ value: pipeline.id, label: pipeline.name }))}
              placeholder="Select pipeline"
            />
          </FormField>
          <FormField label="Stage" error={errors.stageId?.message} hint="Defaults to the first stage.">
            <SelectField
              value={watch('stageId') ?? ''}
              onChange={(value) => setValue('stageId', value)}
              options={stages.map((stage) => ({ value: stage.id, label: stage.name }))}
              placeholder="Default first stage"
            />
          </FormField>
          <FormField label="Customer" error={errors.customerId?.message}>
            <SelectField
              value={watch('customerId') ?? ''}
              onChange={(value) => setValue('customerId', value)}
              options={customers}
              placeholder="No customer"
            />
          </FormField>
          <FormField label="Lead" error={errors.leadId?.message}>
            <SelectField
              value={watch('leadId') ?? ''}
              onChange={(value) => setValue('leadId', value)}
              options={leads}
              placeholder="No lead"
            />
          </FormField>
          <FormField label="Value" error={errors.value?.message}>
            <Input type="number" min={0} step="0.01" {...register('value')} />
          </FormField>
          <FormField label="Currency" error={errors.currency?.message}>
            <Input maxLength={3} {...register('currency')} />
          </FormField>
          <FormField label="Probability (%)" error={errors.probability?.message}>
            <Input type="number" min={0} max={100} {...register('probability')} />
          </FormField>
          <FormField label="Expected close date" error={errors.expectedCloseDate?.message}>
            <Input type="date" {...register('expectedCloseDate')} />
          </FormField>
          <FormField label="Owner" error={errors.ownerId?.message}>
            <SelectField
              value={watch('ownerId') ?? ''}
              onChange={(value) => setValue('ownerId', value)}
              options={users.map((user) => ({ value: user.id, label: `${user.firstName} ${user.lastName}` }))}
              placeholder="Assign to me (default)"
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
          <FormField label="Description" error={errors.description?.message} className="sm:col-span-2">
            <Textarea rows={3} {...register('description')} />
          </FormField>
          <div className="sm:col-span-2">
            <p className="text-sm font-medium">Tags</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {tags.map((tag) => {
                const selected = selectedTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() =>
                      setValue('tagIds', selected ? selectedTags.filter((id) => id !== tag.id) : [...selectedTags, tag.id])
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
              })}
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
              {deal ? 'Save changes' : 'Create deal'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
