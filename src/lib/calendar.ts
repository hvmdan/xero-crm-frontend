export type CalendarView = 'month' | 'week' | 'day';

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function endOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(23, 59, 59, 999);
  return copy;
}

export function startOfWeek(date: Date): Date {
  const copy = startOfDay(date);
  const day = copy.getDay();
  copy.setDate(copy.getDate() - (day === 0 ? 6 : day - 1));
  return copy;
}

export function endOfWeek(date: Date): Date {
  const start = startOfWeek(date);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return endOfDay(end);
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatTime(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(date);
}

export function rangeForView(date: Date, view: CalendarView): { start: Date; end: Date } {
  if (view === 'day') return { start: startOfDay(date), end: endOfDay(date) };
  if (view === 'week') return { start: startOfWeek(date), end: endOfWeek(date) };
  const first = startOfMonth(date);
  const gridStart = startOfWeek(first);
  return { start: gridStart, end: endOfDay(addDays(gridStart, 41)) };
}

export function daysForView(date: Date, view: CalendarView): Date[] {
  if (view === 'day') return [date];
  if (view === 'week') {
    const start = startOfWeek(date);
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  }
  const { start } = rangeForView(date, 'month');
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function titleForView(date: Date, view: CalendarView): string {
  if (view === 'day') {
    return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(date);
  }
  if (view === 'week') {
    const start = startOfWeek(date);
    const end = endOfWeek(date);
    return `${new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(start)} – ${new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(end)}`;
  }
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
}
