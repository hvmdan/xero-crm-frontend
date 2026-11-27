import type { CustomFieldRecord, CustomFieldType } from '@/lib/api/administration';

export type CustomFieldDraft = Record<string, unknown>;

export function isMissingCustomValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function normalizeFieldOptions(raw: unknown): Array<{ label: string; value: string }> {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (typeof item === 'string') return item.trim() ? [{ label: item.trim(), value: item.trim() }] : [];
    if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>;
      const value = typeof record.value === 'string' ? record.value.trim() : '';
      if (!value) return [];
      const label = typeof record.label === 'string' && record.label.trim() ? record.label.trim() : value;
      return [{ label, value }];
    }
    return [];
  });
}

/** Converts stored/default values into the shape used by form controls. */
export function toFormValue(type: CustomFieldType, raw: unknown): unknown {
  if (raw === null || raw === undefined) {
    if (type === 'BOOLEAN') return false;
    if (type === 'MULTISELECT') return [] as string[];
    if (type === 'SELECT') return '';
    return '';
  }
  if (type === 'MULTISELECT') return Array.isArray(raw) ? raw.map(String) : [] as string[];
  if (type === 'BOOLEAN') return raw === true || raw === 'true' || raw === '1';
  if (type === 'DATETIME' && typeof raw === 'string') {
    const date = new Date(raw);
    if (!Number.isNaN(date.getTime())) {
      const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
      return local;
    }
  }
  return raw;
}

/** Converts a form value into the backend payload representation. */
export function toPayloadValue(type: CustomFieldType, value: unknown): unknown {
  // The API DTO requires a defined value; empty strings/arrays are normalized
  // to JSON null by the server and therefore also clear existing values.
  if (isMissingCustomValue(value)) return type === 'MULTISELECT' ? [] : '';
  switch (type) {
    case 'NUMBER': {
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    }
    case 'BOOLEAN':
      return value === true || value === 'true' || value === '1';
    case 'MULTISELECT': {
      const values = Array.isArray(value) ? [...new Set(value.map(String))] : [];
      return values.length ? values : null;
    }
    case 'DATETIME': {
      if (typeof value !== 'string') return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date.toISOString();
    }
    case 'URL': {
      if (typeof value !== 'string') return null;
      try {
        const parsed = new URL(value.trim());
        return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password
          ? parsed.toString()
          : null;
      } catch {
        return null;
      }
    }
    default:
      return typeof value === 'string' ? value.trim() : value;
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s().-]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Client-side mirror of the server validation, used to show inline errors early. */
export function validateCustomValue(field: CustomFieldRecord, value: unknown): string | undefined {
  const type = field.type as CustomFieldType;
  if (isMissingCustomValue(value)) {
    return field.isRequired ? `${field.label} is required.` : undefined;
  }
  const text = typeof value === 'string' ? value.trim() : '';
  switch (type) {
    case 'TEXT':
      return text.length > 2000 ? `${field.label} is too long.` : undefined;
    case 'TEXTAREA':
      return text.length > 20000 ? `${field.label} is too long.` : undefined;
    case 'NUMBER':
      return Number.isFinite(Number(value)) ? undefined : `${field.label} must be a number.`;
    case 'DATE': {
      if (!DATE_PATTERN.test(text)) return `${field.label} must be YYYY-MM-DD.`;
      const parsed = new Date(`${text}T00:00:00.000Z`);
      return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text
        ? `${field.label} is not a valid date.`
        : undefined;
    }
    case 'DATETIME':
      return Number.isNaN(new Date(String(value)).getTime()) ? `${field.label} is not a valid date-time.` : undefined;
    case 'BOOLEAN':
      return typeof value === 'boolean' ? undefined : `${field.label} must be true or false.`;
    case 'SELECT': {
      const options = normalizeFieldOptions(field.options).map((option) => option.value);
      return options.includes(text) ? undefined : `${field.label} must be one of its options.`;
    }
    case 'MULTISELECT': {
      if (!Array.isArray(value)) return `${field.label} must be a list of options.`;
      const options = normalizeFieldOptions(field.options).map((option) => option.value);
      return value.every((item) => options.includes(String(item))) ? undefined : `${field.label} has an invalid option.`;
    }
    case 'EMAIL':
      return text.length <= 254 && EMAIL_PATTERN.test(text) ? undefined : `${field.label} must be a valid email.`;
    case 'PHONE': {
      const digits = text.replace(/\D/g, '').length;
      return text.length <= 32 && PHONE_PATTERN.test(text) && digits >= 7 && digits <= 20
        ? undefined
        : `${field.label} must be a valid phone number.`;
    }
    case 'URL': {
      if (text.length > 2048) return `${field.label} is too long.`;
      try {
        const parsed = new URL(text);
        return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password
          ? undefined
          : `${field.label} must be an http(s) URL without credentials.`;
      } catch {
        return `${field.label} must be a valid URL.`;
      }
    }
    default:
      return undefined;
  }
}
