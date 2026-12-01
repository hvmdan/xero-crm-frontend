import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveAnalyticsRange } from '@/lib/analytics';

const NOW = new Date('2026-06-15T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('resolveAnalyticsRange', () => {
  it('returns no bounds for "all"', () => {
    expect(resolveAnalyticsRange('all', { from: '', to: '' })).toEqual({});
  });

  it('returns an empty range when a custom range is incomplete or invalid', () => {
    expect(resolveAnalyticsRange('custom', { from: '', to: '' })).toEqual({});
    expect(resolveAnalyticsRange('custom', { from: '2026-01-01', to: '' })).toEqual({});
    expect(resolveAnalyticsRange('custom', { from: 'nonsense', to: 'also-bad' })).toEqual({});
  });

  it('maps a custom range to inclusive day boundaries', () => {
    const result = resolveAnalyticsRange('custom', { from: '2026-01-01', to: '2026-01-31' });
    const from = new Date(result.from as string);
    const to = new Date(result.to as string);
    expect([from.getFullYear(), from.getMonth(), from.getDate()]).toEqual([2026, 0, 1]);
    expect([from.getHours(), from.getMinutes(), from.getSeconds()]).toEqual([0, 0, 0]);
    expect([to.getMonth(), to.getDate()]).toEqual([0, 31]);
    expect([to.getHours(), to.getMinutes()]).toEqual([23, 59]);
    expect(from.getTime()).toBeLessThanOrEqual(to.getTime());
  });

  it('bounds "today" from the start of the day to now', () => {
    const result = resolveAnalyticsRange('today', { from: '', to: '' });
    const from = new Date(result.from as string);
    expect([from.getHours(), from.getMinutes(), from.getSeconds()]).toEqual([0, 0, 0]);
    expect(result.to).toBe(NOW.toISOString());
  });

  it('bounds "thisMonth" from the first day to now', () => {
    const result = resolveAnalyticsRange('thisMonth', { from: '', to: '' });
    const from = new Date(result.from as string);
    expect(from.getDate()).toBe(1);
    expect([from.getHours(), from.getMinutes()]).toEqual([0, 0]);
    expect(result.to).toBe(NOW.toISOString());
  });

  it('bounds "previousMonth" to the full previous calendar month', () => {
    const result = resolveAnalyticsRange('previousMonth', { from: '', to: '' });
    const from = new Date(result.from as string);
    const to = new Date(result.to as string);
    expect([from.getMonth(), from.getDate()]).toEqual([4, 1]); // 1 May, one month before June
    expect([to.getMonth(), to.getDate()]).toEqual([4, 31]);
    expect([to.getHours(), to.getMinutes()]).toEqual([23, 59]);
  });

  it('bounds relative ranges ending at now', () => {
    const result = resolveAnalyticsRange('7d', { from: '', to: '' });
    expect(result.to).toBe(NOW.toISOString());
    const span = NOW.getTime() - new Date(result.from as string).getTime();
    expect(span).toBeGreaterThanOrEqual(6 * 86_400_000);
    expect(span).toBeLessThanOrEqual(8 * 86_400_000);
  });
});
