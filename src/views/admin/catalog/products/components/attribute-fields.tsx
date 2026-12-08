import { Fragment } from 'react';
import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import { Field } from '@/components/hook-form';

interface AttributeFieldsProps {
  attributes: AttributeDef[];
  namePrefix: string;
  disabled?: boolean;
}

function requiredLabel(label: string, required?: boolean): string {
  return required ? `${label} *` : label;
}

export default function AttributeFields({
  attributes,
  namePrefix,
  disabled,
}: AttributeFieldsProps) {
  if (!attributes.length) {
    return (
      <p className="text-sm text-muted-foreground">ویژگی فعالی برای این بخش تعریف نشده است.</p>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {attributes.map((attr) => {
        const name = `${namePrefix}.${attr.key}`;
        const label = requiredLabel(attr.label, attr.required);

        switch (attr.kind) {
          case 'text':
            return (
              <div key={attr.key}>
                <Field.Text
                  name={name}
                  label={label}
                  disabled={disabled}
                  fullWidth
                  required={attr.required}
                />
              </div>
            );
          case 'number':
            return (
              <div key={attr.key}>
                <Field.Text
                  name={name}
                  label={label}
                  type="number"
                  disabled={disabled}
                  fullWidth
                  required={attr.required}
                />
              </div>
            );
          case 'boolean':
            return (
              <div key={attr.key}>
                <Field.Switch name={name} label={label} disabled={disabled} />
              </div>
            );
          case 'enum':
            return (
              <div key={attr.key}>
                <Field.Select
                  name={name}
                  label={label}
                  disabled={disabled}
                  required={attr.required}
                  fullWidth
                  native
                >
                  <option value="">انتخاب کنید</option>
                  {(attr.enumValues ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Field.Select>
              </div>
            );
          case 'multi-enum':
            return (
              <div key={attr.key}>
                <Field.MultiSelect
                  name={name}
                  label={label}
                  options={(attr.enumValues ?? []).map((value) => ({ label: value, value }))}
                  placeholder="انتخاب کنید"
                  checkbox
                  chip
                  disabled={disabled}
                />
              </div>
            );
          case 'json':
            return (
              <div key={attr.key} className="md:col-span-2">
                <Field.Text
                  name={name}
                  label={label}
                  disabled={disabled}
                  fullWidth
                  multiline
                  minRows={4}
                  helperText="مقدار JSON را به صورت قالب معتبر وارد کنید"
                />
              </div>
            );
          case 'color':
            return (
              <div key={attr.key}>
                <Field.Select
                  name={name}
                  label={label}
                  disabled={disabled}
                  required={attr.required}
                  fullWidth
                  native
                >
                  <option value="">انتخاب کنید</option>
                  {(attr.values ?? []).map((color) => (
                    <option key={color.key} value={color.key}>
                      {color.name}
                    </option>
                  ))}
                </Field.Select>
              </div>
            );
          default:
            return (
              <Fragment key={attr.key}>
                <div className="md:col-span-2 text-sm text-muted-foreground">
                  <p>ویژگی {attr.label} پشتیبانی نمی‌شود.</p>
                </div>
              </Fragment>
            );
        }
      })}
    </div>
  );
}
