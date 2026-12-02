import { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { customFieldsApi, type CustomFieldEntity, type CustomFieldRecord } from '@/lib/api/administration';
import { useAuth } from '@/providers/AuthProvider';
import { toFormValue, toPayloadValue, validateCustomValue, type CustomFieldDraft } from '@/lib/custom-fields';

interface Options {
  entity: CustomFieldEntity;
  recordId?: string;
  open: boolean;
  canWrite?: boolean;
}

export function useCustomFields({ entity, recordId, open, canWrite = false }: Options) {
  const { hasPermission } = useAuth();
  const canRead = hasPermission('settings:read');
  const [draft, setDraft] = useState<CustomFieldDraft>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const definitions = useQuery({
    queryKey: ['custom-fields', 'definitions', entity],
    queryFn: () => customFieldsApi.list({ entity, limit: 100 }),
    enabled: open && canRead,
  });
  const stored = useQuery({
    queryKey: ['custom-fields', 'values', entity, recordId ?? 'new'],
    queryFn: () => customFieldsApi.values(entity, recordId as string),
    enabled: open && canRead && Boolean(recordId),
  });

  const fields: CustomFieldRecord[] = (definitions.data?.data ?? []).filter((field) => field.isActive !== false);

  useEffect(() => {
    if (!open || !canRead) return;
    const values = new Map((stored.data?.data ?? []).map((item) => [item.fieldId, item.value]));
    const next: CustomFieldDraft = {};
    for (const field of fields) {
      const raw = values.has(field.id)
        ? values.get(field.id)
        : field.defaultValue !== undefined && field.defaultValue !== null
          ? field.defaultValue
          : undefined;
      next[field.id] = toFormValue(field.type, raw);
    }
    setDraft(next);
    setErrors({});
    // Definitions and stored values are refreshed only after saves; re-initialising
    // here keeps disabled/deleted fields out of the draft and edit forms prefilled.
  }, [open, canRead, definitions.data, stored.data, entity, recordId]); // eslint-disable-line react-hooks/exhaustive-deps

  const setField = useCallback((fieldId: string, value: unknown) => {
    setDraft((current) => ({ ...current, [fieldId]: value }));
    setErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
  }, []);

  const validate = useCallback(() => {
    if (!canRead) return true;
    const next: Record<string, string> = {};
    for (const field of fields) {
      const message = validateCustomValue(field, draft[field.id]);
      if (message) next[field.id] = message;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }, [canRead, fields, draft]);

  const payload = useCallback(() => {
    if (!canRead) return [] as Array<{ fieldId: string; value: unknown }>;
    return fields.map((field) => ({
      fieldId: field.id,
      value: toPayloadValue(field.type, draft[field.id]),
    }));
  }, [canRead, fields, draft]);

  const save = useCallback(
    async (targetEntity: CustomFieldEntity, targetId: string) => {
      const values = payload();
      if (!canWrite || !canRead || !values.length) return;
      await customFieldsApi.setValues(targetEntity, targetId, values);
    },
    [canWrite, canRead, payload],
  );

  return { fields, draft, errors, canRead, canWrite, setField, validate, payload, save };
}
