import { FormField, SelectField } from '@/components/common/FormField';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { normalizeFieldOptions } from '@/lib/custom-fields';
import type { CustomFieldRecord } from '@/lib/api/administration';
import { cn } from '@/lib/utils';

interface Props {
  fields: CustomFieldRecord[];
  draft: Record<string, unknown>;
  errors: Record<string, string>;
  disabled?: boolean;
  onChange: (fieldId: string, value: unknown) => void;
}

export function CustomFieldsSection({ fields, draft, errors, disabled = false, onChange }: Props) {
  if (!fields.length) return null;

  return (
    <div className="sm:col-span-2 space-y-3 border-t pt-4">
      <div>
        <p className="text-sm font-medium">Custom fields</p>
        <p className="text-xs text-muted-foreground">
          {disabled ? 'You can view custom fields but cannot edit them.' : 'Defined fields for this record type.'}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const value = draft[field.id];
          const label = `${field.label}${field.isRequired ? ' *' : ''}`;
          const error = errors[field.id];
          const options = normalizeFieldOptions(field.options);

          if (field.type === 'TEXTAREA') {
            return (
              <FormField key={field.id} label={label} htmlFor={field.id} error={error} className="sm:col-span-2">
                <Textarea
                  id={field.id}
                  rows={3}
                  value={typeof value === 'string' ? value : ''}
                  disabled={disabled}
                  onChange={(event) => onChange(field.id, event.target.value)}
                />
              </FormField>
            );
          }
          if (field.type === 'BOOLEAN') {
            return (
              <FormField key={field.id} label={label} error={error}>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    id={field.id}
                    type="checkbox"
                    checked={Boolean(value)}
                    disabled={disabled}
                    onChange={(event) => onChange(field.id, event.target.checked)}
                  />
                  Yes
                </label>
              </FormField>
            );
          }
          if (field.type === 'SELECT') {
            return (
              <FormField key={field.id} label={label} htmlFor={field.id} error={error}>
                <SelectField
                  id={field.id}
                  value={typeof value === 'string' ? value : ''}
                  disabled={disabled}
                  options={options}
                  placeholder="Select…"
                  onChange={(next) => onChange(field.id, next)}
                />
              </FormField>
            );
          }
          if (field.type === 'MULTISELECT') {
            const selected = Array.isArray(value) ? value.map(String) : [];
            return (
              <FormField key={field.id} label={label} error={error} className="sm:col-span-2">
                <div className="flex flex-wrap gap-2">
                  {options.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No options configured.</p>
                  ) : (
                    options.map((option) => {
                      const active = selected.includes(option.value);
                      return (
                        <button
                          key={option.value}
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            onChange(
                              field.id,
                              active
                                ? selected.filter((item) => item !== option.value)
                                : [...selected, option.value],
                            )
                          }
                          className={cn(
                            'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                            active
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-border text-muted-foreground hover:border-primary/50',
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })
                  )}
                </div>
              </FormField>
            );
          }

          const inputType: Record<string, string> = {
            TEXT: 'text',
            NUMBER: 'number',
            DATE: 'date',
            DATETIME: 'datetime-local',
            EMAIL: 'email',
            PHONE: 'tel',
            URL: 'url',
          };
          return (
            <FormField key={field.id} label={label} htmlFor={field.id} error={error}>
              <Input
                id={field.id}
                type={inputType[field.type] ?? 'text'}
                step={field.type === 'NUMBER' ? 'any' : undefined}
                value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
                disabled={disabled}
                onChange={(event) => onChange(field.id, event.target.value)}
              />
            </FormField>
          );
        })}
      </div>
    </div>
  );
}
