import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField } from '@/components/common/FormField';
import { pipelinesApi, type Pipeline } from '@/lib/api/sales';
import { toMessage } from '@/lib/api/client';

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(120),
  description: z.string().trim().optional(),
  isDefault: z.boolean().optional(),
});
type FormValues = z.infer<typeof schema>;

export function PipelineFormDialog({
  open,
  onOpenChange,
  pipeline,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipeline?: Pipeline | null;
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
    defaultValues: { name: '', description: '', isDefault: false },
  });

  useEffect(() => {
    if (!open) return;
    reset(
      pipeline
        ? { name: pipeline.name, description: pipeline.description ?? '', isDefault: pipeline.isDefault }
        : { name: '', description: '', isDefault: false },
    );
  }, [pipeline, open, reset]);

  const onSubmit = async (values: FormValues) => {
    setBusy(true);
    try {
      const payload = {
        name: values.name,
        description: values.description || undefined,
        isDefault: values.isDefault ?? false,
      };
      if (pipeline) {
        await pipelinesApi.update(pipeline.id, payload);
        toast.success('Pipeline updated.');
      } else {
        await pipelinesApi.create(payload);
        toast.success('Pipeline created with default stages.');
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
          <DialogTitle>{pipeline ? 'Edit pipeline' : 'New pipeline'}</DialogTitle>
          <DialogDescription>
            New pipelines are created with the standard sales stages by the backend.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormField label="Name" error={errors.name?.message}>
            <Input {...register('name')} />
          </FormField>
          <FormField label="Description" error={errors.description?.message}>
            <Textarea rows={3} {...register('description')} />
          </FormField>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" {...register('isDefault')} className="h-4 w-4 rounded border-input accent-violet-600" />
            Use as default pipeline
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner />}
              {pipeline ? 'Save changes' : 'Create pipeline'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
