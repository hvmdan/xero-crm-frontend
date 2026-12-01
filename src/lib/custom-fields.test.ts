import { describe, expect, it } from 'vitest';
import {
  isMissingCustomValue,
  normalizeFieldOptions,
  toFormValue,
  toPayloadValue,
  validateCustomValue,
} from '@/lib/custom-fields';
import type { CustomFieldRecord } from '@/lib/api/administration';

function field(partial: Partial<CustomFieldRecord>): CustomFieldRecord {
  return {
    id: 'f1',
    entity: 'LEAD',
    name: 'field',
    label: 'Field',
    type: 'TEXT',
    isRequired: false,
    isActive: true,
    options: null,
    position: 0,
    createdAt: '',
    updatedAt: '',
    ...partial,
  };
}

describe('isMissingCustomValue', () => {
  it('treats null, undefined, blank strings and empty arrays as missing', () => {
    expect(isMissingCustomValue(null)).toBe(true);
    expect(isMissingCustomValue(undefined)).toBe(true);
    expect(isMissingCustomValue('')).toBe(true);
    expect(isMissingCustomValue('   ')).toBe(true);
    expect(isMissingCustomValue([])).toBe(true);
  });

  it('treats zero, false and non-empty values as present', () => {
    expect(isMissingCustomValue(0)).toBe(false);
    expect(isMissingCustomValue(false)).toBe(false);
    expect(isMissingCustomValue('x')).toBe(false);
    expect(isMissingCustomValue([1])).toBe(false);
  });
});

describe('normalizeFieldOptions', () => {
  it('returns an empty list for non-array input', () => {
    expect(normalizeFieldOptions(null)).toEqual([]);
    expect(normalizeFieldOptions('x')).toEqual([]);
  });

  it('trims string options and drops blanks', () => {
    expect(normalizeFieldOptions([' High ', '', '   ', 'Low'])).toEqual([
      { label: 'High', value: 'High' },
      { label: 'Low', value: 'Low' },
    ]);
  });

  it('reads label/value objects and defaults the label to the value', () => {
    expect(normalizeFieldOptions([{ value: 'a', label: 'Alpha' }, { value: 'b' }])).toEqual([
      { label: 'Alpha', value: 'a' },
      { label: 'b', value: 'b' },
    ]);
  });

  it('drops entries without a usable value', () => {
    expect(normalizeFieldOptions([{ label: 'No value' }, { value: '  ' }, 42])).toEqual([]);
  });
});

describe('toFormValue', () => {
  it('applies type-specific empty defaults', () => {
    expect(toFormValue('BOOLEAN', null)).toBe(false);
    expect(toFormValue('MULTISELECT', undefined)).toEqual([]);
    expect(toFormValue('SELECT', null)).toBe('');
    expect(toFormValue('TEXT', null)).toBe('');
  });

  it('coerces booleans from common representations', () => {
    expect(toFormValue('BOOLEAN', true)).toBe(true);
    expect(toFormValue('BOOLEAN', 'true')).toBe(true);
    expect(toFormValue('BOOLEAN', '1')).toBe(true);
    expect(toFormValue('BOOLEAN', 'false')).toBe(false);
  });

  it('stringifies multiselect arrays', () => {
    expect(toFormValue('MULTISELECT', [1, 2])).toEqual(['1', '2']);
    expect(toFormValue('MULTISELECT', 'not-an-array')).toEqual([]);
  });

  it('converts a UTC datetime into a local datetime-local string of the same instant', () => {
    const iso = '2026-12-01T10:30:00.000Z';
    const local = toFormValue('DATETIME', iso) as string;
    expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(new Date(local).getTime()).toBe(new Date(iso).getTime());
  });

  it('passes unrecognized values through untouched', () => {
    expect(toFormValue('TEXT', 'hello')).toBe('hello');
  });
});

describe('toPayloadValue', () => {
  it('normalizes missing values per type', () => {
    expect(toPayloadValue('TEXT', '   ')).toBe('');
    expect(toPayloadValue('MULTISELECT', [])).toEqual([]);
  });

  it('parses numbers and rejects non-numeric input', () => {
    expect(toPayloadValue('NUMBER', '3.5')).toBe(3.5);
    expect(toPayloadValue('NUMBER', 'abc')).toBeNull();
  });

  it('coerces booleans', () => {
    expect(toPayloadValue('BOOLEAN', 'true')).toBe(true);
    expect(toPayloadValue('BOOLEAN', '1')).toBe(true);
    expect(toPayloadValue('BOOLEAN', 'false')).toBe(false);
  });

  it('deduplicates multiselect values', () => {
    expect(toPayloadValue('MULTISELECT', ['a', 'a', 'b'])).toEqual(['a', 'b']);
  });

  it('converts datetimes to ISO strings and rejects invalid input', () => {
    expect(toPayloadValue('DATETIME', '2026-12-01T10:30:00.000Z')).toBe('2026-12-01T10:30:00.000Z');
    expect(toPayloadValue('DATETIME', 'not-a-date')).toBeNull();
    expect(toPayloadValue('DATETIME', 123)).toBeNull();
  });

  it('accepts only http(s) URLs without embedded credentials', () => {
    expect(toPayloadValue('URL', 'https://example.com/path')).toBe('https://example.com/path');
    expect(toPayloadValue('URL', 'ftp://example.com')).toBeNull();
    expect(toPayloadValue('URL', 'https://user:pass@example.com')).toBeNull();
    expect(toPayloadValue('URL', 'not a url')).toBeNull();
  });

  it('trims plain text values', () => {
    expect(toPayloadValue('TEXT', '  hi  ')).toBe('hi');
  });
});

describe('validateCustomValue', () => {
  it('enforces required values and allows optional blanks', () => {
    expect(validateCustomValue(field({ isRequired: true, label: 'Code' }), '')).toBe('Code is required.');
    expect(validateCustomValue(field({ isRequired: false }), '')).toBeUndefined();
  });

  it('enforces text length limits', () => {
    expect(validateCustomValue(field({ type: 'TEXT' }), 'x'.repeat(2001))).toBe('Field is too long.');
    expect(validateCustomValue(field({ type: 'TEXT' }), 'x'.repeat(2000))).toBeUndefined();
  });

  it('validates numbers', () => {
    expect(validateCustomValue(field({ type: 'NUMBER' }), '42')).toBeUndefined();
    expect(validateCustomValue(field({ type: 'NUMBER' }), 'nope')).toBe('Field must be a number.');
  });

  it('validates DATE format and real calendar dates', () => {
    expect(validateCustomValue(field({ type: 'DATE' }), '2026-12-01')).toBeUndefined();
    expect(validateCustomValue(field({ type: 'DATE' }), '12/01/2026')).toBe('Field must be YYYY-MM-DD.');
    expect(validateCustomValue(field({ type: 'DATE' }), '2026-02-30')).toBe('Field is not a valid date.');
    expect(validateCustomValue(field({ type: 'DATE' }), '2026-13-01')).toBe('Field is not a valid date.');
  });

  it('validates datetimes', () => {
    expect(validateCustomValue(field({ type: 'DATETIME' }), '2026-12-01T10:30')).toBeUndefined();
    expect(validateCustomValue(field({ type: 'DATETIME' }), 'nope')).toBe('Field is not a valid date-time.');
  });

  it('requires booleans to be actual booleans', () => {
    expect(validateCustomValue(field({ type: 'BOOLEAN' }), false)).toBeUndefined();
    expect(validateCustomValue(field({ type: 'BOOLEAN' }), 'true')).toBe('Field must be true or false.');
  });

  it('restricts SELECT values to the configured options', () => {
    const select = field({ type: 'SELECT', options: ['A', 'B'] });
    expect(validateCustomValue(select, 'A')).toBeUndefined();
    expect(validateCustomValue(select, 'C')).toBe('Field must be one of its options.');
  });

  it('restricts every MULTISELECT value to the configured options', () => {
    const multiselect = field({ type: 'MULTISELECT', options: ['A', 'B'] });
    expect(validateCustomValue(multiselect, ['A', 'B'])).toBeUndefined();
    expect(validateCustomValue(multiselect, ['A', 'C'])).toBe('Field has an invalid option.');
    expect(validateCustomValue(multiselect, 'A')).toBe('Field must be a list of options.');
  });

  it('validates emails', () => {
    expect(validateCustomValue(field({ type: 'EMAIL' }), 'a@b.co')).toBeUndefined();
    expect(validateCustomValue(field({ type: 'EMAIL' }), 'nope')).toBe('Field must be a valid email.');
  });

  it('validates phone numbers', () => {
    expect(validateCustomValue(field({ type: 'PHONE' }), '+1 (555) 123-4567')).toBeUndefined();
    expect(validateCustomValue(field({ type: 'PHONE' }), '123')).toBe('Field must be a valid phone number.');
    expect(validateCustomValue(field({ type: 'PHONE' }), 'call me')).toBe('Field must be a valid phone number.');
  });

  it('validates URLs', () => {
    expect(validateCustomValue(field({ type: 'URL' }), 'https://example.com')).toBeUndefined();
    expect(validateCustomValue(field({ type: 'URL' }), 'javascript:alert(1)')).toBe(
      'Field must be an http(s) URL without credentials.',
    );
    expect(validateCustomValue(field({ type: 'URL' }), 'nope')).toBe('Field must be a valid URL.');
  });
});
