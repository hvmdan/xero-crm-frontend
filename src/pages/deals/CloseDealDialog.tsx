import { useState } from 'react';
import { toast } from 'sonner';
import { Trophy, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { FormField } from '@/components/common/FormField';
import { dealsApi, type Deal } from '@/lib/api/sales';
import { toMessage } from '@/lib/api/client';
import { formatCurrency } from '@/lib/dashboard';

export function CloseDealDialog({
  open,
  onOpenChange,
  deal,
  won,
  onClosed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal: Deal;
  won: boolean;
  onClosed: () => void;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const Icon = won ? Trophy : XCircle;

  const close = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const response = won
        ? await dealsApi.win(deal.id, note || undefined)
        : await dealsApi.lose(deal.id, note || undefined);
      toast.success(`Deal marked as ${won ? 'won' : 'lost'}.`);
      onClosed();
      onOpenChange(false);
      setNote('');
      return response;
    } catch (error) {
      toast.error(toMessage(error));
      return null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Icon className={`h-5 w-5 ${won ? 'text-emerald-500' : 'text-destructive'}`} />
            Mark deal as {won ? 'won' : 'lost'}
          </DialogTitle>
          <DialogDescription>
            The backend moves this deal to the pipeline's Closed {won ? 'Won' : 'Lost'} stage and records the
            transition in stage history. No other records are created.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-lg bg-muted/50 p-3 text-sm">
          <p className="font-medium">{deal.name}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatCurrency(deal.value, deal.currency)} · {deal.stage?.name ?? 'Unknown stage'}
          </p>
        </div>
        <FormField label="Note (optional)" hint="Stored with the stage-change history entry.">
          <Textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
        </FormField>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={won ? 'default' : 'destructive'}
            onClick={() => void close()}
            disabled={busy}
          >
            {busy && <Spinner />}
            Confirm {won ? 'win' : 'loss'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
