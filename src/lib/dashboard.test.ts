import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RANGE_LABELS,
  formatCompact,
  formatCurrency,
  formatPercent,
  formatSource,
  resolveRange,
} from '@/lib/dashboard';

const NOW = new Date('2026-06-15T12:00:00.000Z');
const DAY_MS = 86_400_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('RANGE_LABELS', () => {
  it('provides a human label for every range key', () => {
    expect(RANGE_LABELS.today).toBe('Today');
    expect(RANGE_LABELS['7d']).toBe('Last 7 days');
    expect(RANGE_LABELS['30d']).toBe('Last 30 days');
    expect(RANGE_LABELS.all).toBe('All time');
    expect(RANGE_LABELS.custom).toBe('Custom range');
  });
});

describe('resolveRange', () => {
  it('returns no bounds for "all"', () => {
    expect(resolveRange('all', { from: '', to: '' })).toEqual({});
  });

  it('returns an empty range when a custom range is incomplete or invalid', () => {
    expect(resolveRange('custom', { from: '', to: '' })).toEqual({});
    expect(resolveRange('custom', { from: '2026-01-01', to: '' })).toEqual({});
    expect(resolveRange('custom', { from: 'nonsense', to: 'also-bad' })).toEqual({});
  });

  it('maps a custom range to inclusive day boundaries', () => {
    const result = resolveRange('custom', { from: '2026-01-01', to: '2026-01-31' });
    const from = new Date(result.from as string);
    const to = new Date(result.to as string);
    expect([from.getFullYear(), from.getMonth(), from.getDate()]).toEqual([2026, 0, 1]);
    expect([from.getHours(), from.getMinutes(), from.getSeconds()]).toEqual([0, 0, 0]);
    expect([to.getMonth(), to.getDate()]).toEqual([0, 31]);
    expect([to.getHours(), to.getMinutes()]).toEqual([23, 59]);
    expect(from.getTime()).toBeLessThanOrEqual(to.getTime());
  });

  it('bounds "today" from the start of the day to now', () => {
    const result = resolveRange('today', { from: '', to: '' });
    const from = new Date(result.from as string);
    expect([from.getHours(), from.getMinutes(), from.getSeconds()]).toEqual([0, 0, 0]);
    expect(result.to).toBe(NOW.toISOString());
  });

  it('bounds relative ranges ending at now', () => {
    const seven = resolveRange('7d', { from: '', to: '' });
    expect(seven.to).toBe(NOW.toISOString());
    const span = NOW.getTime() - new Date(seven.from as string).getTime();
    expect(span).toBeGreaterThanOrEqual(6 * DAY_MS);
    expect(span).toBeLessThanOrEqual(8 * DAY_MS);

    const thirty = resolveRange('30d', { from: '', to: '' });
    const span30 = NOW.getTime() - new Date(thirty.from as string).getTime();
    expect(span30).toBeGreaterThanOrEqual(29 * DAY_MS);
    expect(span30).toBeLessThanOrEqual(31 * DAY_MS);
  });
});

describe('formatPercent', () => {
  it('renders a ratio as a rounded whole percentage', () => {
    expect(formatPercent(0.256)).toBe('26%');
    expect(formatPercent(0.5)).toBe('50%');
    expect(formatPercent(0)).toBe('0%');
  });
});

describe('formatSource', () => {
  it('turns a snake_case source into a title-cased label', () => {
    expect(formatSource('google_ads')).toBe('Google Ads');
    expect(formatSource('WEB_FORM')).toBe('Web Form');
    expect(formatSource('')).toBe('');
  });
});

describe('formatCurrency', () => {
  it('formats a number as a currency string without decimals', () => {
    // The active locale drives grouping/symbol, so assert on the significant digits.
    expect(formatCurrency(1234).replace(/\D/g, '')).toBe('1234');
  });
});

describe('formatCompact', () => {
  it('returns a non-empty compact representation', () => {
    expect(formatCompact(1500).length).toBeGreaterThan(0);
    expect(formatCompact(1_500_000).replace(/\D/g, '')).toContain('15');
  });
});
