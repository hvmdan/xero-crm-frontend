import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  dateKey,
  daysForView,
  endOfDay,
  endOfMonth,
  endOfWeek,
  rangeForView,
  sameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from '@/lib/calendar';

const MID_WEEK = new Date(2026, 11, 2, 15, 30); // Wed, 2 Dec 2026, local time

describe('day boundaries', () => {
  it('startOfDay and endOfDay bracket the day', () => {
    expect(startOfDay(MID_WEEK).getHours()).toBe(0);
    expect(startOfDay(MID_WEEK).getMinutes()).toBe(0);
    expect(endOfDay(MID_WEEK).getHours()).toBe(23);
    expect(endOfDay(MID_WEEK).getMinutes()).toBe(59);
    expect(endOfDay(MID_WEEK).getTime()).toBeGreaterThan(startOfDay(MID_WEEK).getTime());
  });
});

describe('week boundaries', () => {
  it('startOfWeek returns the Monday at midnight', () => {
    const start = startOfWeek(MID_WEEK);
    expect(start.getDay()).toBe(1);
    expect(start.getTime()).toBeLessThanOrEqual(MID_WEEK.getTime());
    expect(MID_WEEK.getTime() - start.getTime()).toBeLessThan(7 * 86_400_000);
  });

  it('endOfWeek returns the Sunday of the same week', () => {
    const end = endOfWeek(MID_WEEK);
    expect(end.getDay()).toBe(0);
    expect(end.getTime()).toBeGreaterThanOrEqual(MID_WEEK.getTime());
  });
});

describe('month boundaries', () => {
  it('startOfMonth lands on the first day and endOfMonth on the last', () => {
    expect(startOfMonth(MID_WEEK).getDate()).toBe(1);
    expect(endOfMonth(MID_WEEK).getDate()).toBe(31);
  });

  it('endOfMonth handles February and leap years', () => {
    expect(endOfMonth(new Date(2026, 1, 10)).getDate()).toBe(28);
    expect(endOfMonth(new Date(2028, 1, 10)).getDate()).toBe(29);
  });
});

describe('arithmetic helpers', () => {
  it('addDays crosses month and year boundaries', () => {
    expect(dateKey(addDays(new Date(2026, 11, 31), 1))).toBe('2027-01-01');
  });

  it('addMonths returns the first of the target month', () => {
    const result = addMonths(new Date(2026, 11, 15), 1);
    expect(result.getFullYear()).toBe(2027);
    expect(result.getMonth()).toBe(0);
    expect(result.getDate()).toBe(1);
  });

  it('sameDay ignores the time component', () => {
    expect(sameDay(new Date(2026, 11, 2, 1), new Date(2026, 11, 2, 23))).toBe(true);
    expect(sameDay(new Date(2026, 11, 2), new Date(2026, 11, 3))).toBe(false);
  });

  it('dateKey zero-pads the month and day', () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('view ranges', () => {
  it('day view spans the full local day', () => {
    const { start, end } = rangeForView(MID_WEEK, 'day');
    expect(start.getTime()).toBe(startOfDay(MID_WEEK).getTime());
    expect(end.getTime()).toBe(endOfDay(MID_WEEK).getTime());
  });

  it('month view is a six-week grid starting on a Monday', () => {
    const { start, end } = rangeForView(MID_WEEK, 'month');
    expect(start.getDay()).toBe(1);
    expect(start.getTime()).toBe(startOfWeek(startOfMonth(MID_WEEK)).getTime());
    expect(end.getTime()).toBe(endOfDay(addDays(start, 41)).getTime());
  });

  it('daysForView returns the expected number of days per view', () => {
    expect(daysForView(MID_WEEK, 'day')).toHaveLength(1);
    expect(daysForView(MID_WEEK, 'week')).toHaveLength(7);
    expect(daysForView(MID_WEEK, 'month')).toHaveLength(42);
  });
});

describe('immutability', () => {
  it('never mutates the input date', () => {
    const original = new Date(2026, 11, 2, 15, 30);
    const before = original.getTime();
    startOfWeek(original);
    startOfMonth(original);
    addDays(original, 5);
    addMonths(original, 3);
    expect(original.getTime()).toBe(before);
  });
});
