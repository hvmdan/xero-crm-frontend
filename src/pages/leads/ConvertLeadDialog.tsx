import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField, SelectField } from '@/components/common/FormField';
import { leadsApi, type ConvertResult, type Lead } from '@/lib/api/leads';
import { associationsApi, type PipelineOption } from '@/lib/api/associations';
import { toMessage } from '@/lib/api/client';

const schema = z.object({
  createDeal: z.boolean().optional(),
  pipelineId: z.string().optional(),
  stageId: z.string().optional(),
  dealValue: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || (!Number.isNaN(Number(value)) && Number(value) >= 0),
      'Enter a valid non-negative amount.',
    ),
  currency: z.string().trim().max(3).optional(),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: Lead;
  pipelines: PipelineOption[];
  onConverted: (result: ConvertResult) => void;
}

export function ConvertLeadDialog({ open, onOpenChange, lead, pipelines, onConverted }: Props) {
  const { hasPermission } = useAuth();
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
    defaultValues: { createDeal: false, currency: 'USD' },
  });

  const createDeal = watch('createDeal');
  const pipelineId = watch('pipelineId');

  useEffect(() => {
    if (!open) return;
    const defaultPipeline = pipelines.find((pipeline) => pipeline.isDefault) ?? pipelines[0];
    reset({
      createDeal: false,
      pipelineId: defaultPipeline?.id ?? '',
      stageId: '',
      currency: 'USD',
    });
  }, [open, pipelines, reset]);

  const stages = useQuery({
    queryKey: ['pipelines', pipelineId, 'stages'],
    queryFn: () => associationsApi.pipelineStages(pipelineId!),
    enabled: Boolean(createDeal && pipelineId) && hasPermission('pipelines:read'),
  });

  const onSubmit = async (values: FormValues) => {
    if (busy) return;
    setBusy(true);
    try {
      const response = await leadsApi.convert(lead.id, {
        createDeal: Boolean(values.createDeal),
        pipelineId: values.createDeal ? values.pipelineId || undefined : undefined,
        stageId: values.createDeal ? values.stageId || undefined : undefined,
        dealValue: values.createDeal ? (values.dealValue ? Number(values.dealValue) : 0) : undefined,
        currency: values.createDeal ? values.currency || 'USD' : undefined,
      });
      const result = response.data;
      toast.success(
        result.dealId
          ? 'Lead converted into a customer and deal.'
          : 'Lead converted into a customer.',
      );
      onConverted(result);
      onOpenChange(false);
    } catch (error) {
      toast.error(toMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Convert lead</DialogTitle>
          <DialogDescription>This action is performed once and cannot be undone.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 text-primary" /> What will happen
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-6 text-xs text-muted-foreground">
              <li>A new active customer is created from the lead's details.</li>
              <li>Activities, notes, tasks and documents linked to the lead are moved to that customer.</li>
              <li>The lead is marked as won and cannot be converted again.</li>
              {watch('createDeal') && <li>An open deal is created in the selected pipeline.</li>}
            </ul>
            {lead.customerId && (
              <p className="mt-2 flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                This lead has an existing customer link. Conversion still creates a new customer record.
              </p>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={Boolean(createDeal)}
              onChange={(event) => setValue('createDeal', event.target.checked)}
              className="h-4 w-4 rounded border-input accent-violet-600"
            />
            Also create a deal
          </label>

          {createDeal && (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Pipeline" error={errors.pipelineId?.message}>
                <SelectField
                  value={pipelineId ?? ''}
                  onChange={(value) => {
                    setValue('pipelineId', value);
                    setValue('stageId', '');
                  }}
                  options={pipelines.map((pipeline) => ({
                    value: pipeline.id,
                    label: pipeline.name,
                  }))}
                  placeholder={pipelines.length ? 'Select pipeline' : 'No pipelines available'}
                />
              </FormField>
              <FormField
                label="Stage"
                error={errors.stageId?.message}
                hint="Leave empty to use the first stage of the pipeline."
              >
                <SelectField
                  value={watch('stageId') ?? ''}
                  onChange={(value) => setValue('stageId', value)}
                  options={(stages.data ?? pipelines.find((p) => p.id === pipelineId)?.stages ?? []).map((stage) => ({
                    value: stage.id,
                    label: stage.name,
                  }))}
                  placeholder="Default first stage"
                />
              </FormField>
              <FormField label="Deal value" error={errors.dealValue?.message}>
                <Input type="number" min={0} step="0.01" placeholder="0" {...register('dealValue')} />
              </FormField>
              <FormField label="Currency" error={errors.currency?.message}>
                <Input maxLength={3} {...register('currency')} />
              </FormField>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || (createDeal && pipelines.length === 0)}>
              {busy && <Spinner />}
              {busy ? 'Converting…' : 'Convert lead'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
