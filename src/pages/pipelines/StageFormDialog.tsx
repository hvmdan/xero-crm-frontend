import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField } from '@/components/common/FormField';
import { pipelinesApi, type Stage } from '@/lib/api/sales';
import { toMessage } from '@/lib/api/client';

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(120),
  probability: z.string().trim().optional().refine(
    (value) => !value || (!Number.isNaN(Number(value)) && Number(value) >= 0 && Number(value) <= 100),
    'Use a number between 0 and 100.',
  ),
  color: z.string().trim().optional(),
  isClosed: z.boolean().optional(),
  isWon: z.boolean().optional(),
});
type FormValues = z.infer<typeof schema>;

export function StageFormDialog({
  open,
  onOpenChange,
  pipelineId,
  stage,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelineId: string;
  stage?: Stage | null;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', probability: '0', color: '', isClosed: false, isWon: false },
  });

  useEffect(() => {
    if (!open) return;
    reset(
      stage
        ? {
            name: stage.name,
            probability: String(stage.probability ?? 0),
            color: stage.color ?? '',
            isClosed: stage.isClosed,
            isWon: stage.isWon,
          }
        : { name: '', probability: '0', color: '', isClosed: false, isWon: false },
    );
  }, [stage, open, reset]);

  const onSubmit = async (values: FormValues) => {
    setBusy(true);
    try {
      const payload = {
        name: values.name,
        probability: values.probability ? Number(values.probability) : 0,
        color: values.color || undefined,
        isClosed: values.isClosed ?? false,
        isWon: values.isWon ?? false,
      };
      if (stage) {
        await pipelinesApi.updateStage(pipelineId, stage.id, payload);
        toast.success('Stage updated.');
      } else {
        await pipelinesApi.createStage(pipelineId, payload);
        toast.success('Stage created.');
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
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{stage ? 'Edit stage' : 'New stage'}</DialogTitle>
          <DialogDescription>Stages control pipeline order, probability and win/loss status.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField label="Name" error={errors.name?.message}>
            <Input {...register('name')} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Probability (%)" error={errors.probability?.message}>
              <Input type="number" min={0} max={100} {...register('probability')} />
            </FormField>
            <FormField label="Color" error={errors.color?.message} hint="CSS color, e.g. #6366f1">
              <Input placeholder="#6366f1" {...register('color')} />
            </FormField>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" {...register('isClosed')} className="h-4 w-4 accent-violet-600" />
              Closed stage
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" {...register('isWon')} className="h-4 w-4 accent-violet-600" />
              Won stage
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner />}
              {stage ? 'Save changes' : 'Create stage'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
