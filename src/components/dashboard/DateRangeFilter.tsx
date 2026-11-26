import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { RANGE_LABELS, type CustomRange, type RangeKey } from '@/lib/dashboard';
import { cn } from '@/lib/utils';

const PRESETS: RangeKey[] = ['today', '7d', '30d', 'all'];

interface Props {
  value: RangeKey;
  custom: CustomRange;
  onChange: (key: RangeKey) => void;
  onCustomChange: (range: CustomRange) => void;
}

export function DateRangeFilter({ value, custom, onChange, onCustomChange }: Props) {
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex rounded-lg border border-border bg-card p-1 shadow-sm">
        {PRESETS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
              value === key
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            {RANGE_LABELS[key]}
          </button>
        ))}
      </div>

      <Dialog>
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={cn('h-[38px] gap-2', value === 'custom' && 'border-primary text-primary')}
          >
            <CalendarDays className="h-4 w-4" />
            Custom
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Custom date range</DialogTitle>
            <DialogDescription>Analytics filters accept ISO dates. Both fields are required.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="range-from">From</Label>
              <Input
                id="range-from"
                type="date"
                max={custom.to || today}
                value={custom.from}
                onChange={(event) => onCustomChange({ ...custom, from: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="range-to">To</Label>
              <Input
                id="range-to"
                type="date"
                min={custom.from}
                max={today}
                value={custom.to}
                onChange={(event) => onCustomChange({ ...custom, to: event.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={!custom.from || !custom.to}
              onClick={() => onChange('custom')}
            >
              Apply range
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
