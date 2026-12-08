'use client';

import type { JSX } from 'react';
import { useFieldArray, type Control } from 'react-hook-form';
import { Field } from '@/components/hook-form';
import Orderly from '@/components/orderly';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Plus, Trash2 } from 'lucide-react';
import ColorIcon from './color-icon';
import {
  COLOR_FAMILY_OPTIONS,
  createEmptyColorValue,
  type ProductTypeFormValues,
} from '../product-type-helpers';

type ColorValuesEditorProps = {
  control: Control<ProductTypeFormValues>;
  attributeIndex: number;
};

type ColorValueItemProps = {
  control: Control<ProductTypeFormValues>;
  attributeIndex: number;
  colorIndex: number;
  onRemove: () => void;
  canRemove: boolean;
};

export default function ColorValuesEditor({
  control,
  attributeIndex,
}: ColorValuesEditorProps): JSX.Element {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `attributes.${attributeIndex}.colorValues` as const,
  });

  return (
    <div className="flex flex-wrap gap-2">
      {fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">برای این ویژگی هنوز رنگی تعریف نشده است.</p>
      ) : null}

      {fields.map((field, colorIndex) => (
        <Orderly
          key={field.id}
          buttonProps={{
            variant: 'contained',
            children: field.rtlName || field.name || field.key || `رنگ ${colorIndex + 1}`,
            startIcon: <ColorIcon swatches={field.swatches.map((x) => x.value)} />,
          }}
        >
          <ColorValueItem
            control={control}
            attributeIndex={attributeIndex}
            colorIndex={colorIndex}
            onRemove={() => remove(colorIndex)}
            canRemove={fields.length > 1}
          />
        </Orderly>
      ))}

      <Button type="button" variant="outline" onClick={() => append(createEmptyColorValue())}>
        <Plus />
        افزودن رنگ جدید
      </Button>
    </div>
  );
}

function ColorValueItem({
  control,
  attributeIndex,
  colorIndex,
  onRemove,
  canRemove,
}: ColorValueItemProps): JSX.Element {
  const swatchName = `attributes.${attributeIndex}.colorValues.${colorIndex}.swatches` as const;
  const { fields: swatchFields, append, remove } = useFieldArray({ control, name: swatchName });
  const swatchLimitReached = swatchFields.length >= 6;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">رنگ #{colorIndex + 1}</h3>
        <div className="flex items-center gap-2">
          <Field.Switch
            name={`attributes.${attributeIndex}.colorValues.${colorIndex}.active`}
            label="فعال"
          />
          <Button
            type="button"
            variant="destructive"
            size="sm"
            aria-label="حذف رنگ"
            onClick={onRemove}
            disabled={!canRemove}
          >
            <Trash2 />
            حذف
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Field.Text
          name={`attributes.${attributeIndex}.colorValues.${colorIndex}.key`}
          label="شناسه رنگ *"
          inputProps={{ dir: 'ltr' }}
        />
        <Field.Text
          name={`attributes.${attributeIndex}.colorValues.${colorIndex}.name`}
          label="نام نمایش"
        />
        <Field.Select
          name={`attributes.${attributeIndex}.colorValues.${colorIndex}.family`}
          label="خانواده رنگ"
          native
        >
          <option value="">انتخاب کنید</option>
          {COLOR_FAMILY_OPTIONS.map((option) => (
            <option key={option.value || 'unset'} value={option.value}>
              {option.label}
            </option>
          ))}
        </Field.Select>
        <Field.Text
          name={`attributes.${attributeIndex}.colorValues.${colorIndex}.rtlName`}
          label="نام جایگزین (RTL)"
        />
      </div>

      <Field.Text
        name={`attributes.${attributeIndex}.colorValues.${colorIndex}.aliases`}
        label="نام‌های مستعار"
        multiline
        minRows={2}
        helperText="هر نام را در خط جداگانه وارد کنید"
      />

      <Separator />

      <div className="space-y-2">
        <h4 className="text-sm font-semibold">کدهای رنگ</h4>
        <div className="space-y-2">
          {swatchFields.map((swatch, swatchIndex) => (
            <div key={swatch.id} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Field.Text
                  name={`attributes.${attributeIndex}.colorValues.${colorIndex}.swatches.${swatchIndex}.value`}
                  label={`کد ${swatchIndex + 1}`}
                  inputProps={{ dir: 'ltr', placeholder: '#FFFFFF' }}
                  type="color"
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="حذف کد رنگ"
                onClick={() => remove(swatchIndex)}
                disabled={swatchFields.length <= 1}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </div>

        <Button
          type="button"
          variant="link"
          className="px-0"
          onClick={() => append({ value: '#FFFFFF' })}
          disabled={swatchLimitReached}
        >
          افزودن کد رنگ
        </Button>
      </div>
    </div>
  );
}
