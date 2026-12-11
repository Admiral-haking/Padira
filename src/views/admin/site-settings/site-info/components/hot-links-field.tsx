'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';

import { Field } from '@/components/hook-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { SiteInfoFormValues } from '../site-info-form';
import { SiteInfoTextField } from './site-info-control';

interface HotLinksFieldProps {
  disabled?: boolean;
}

const EMPTY_LINK: SiteInfoFormValues['hotLinks'][number] = { title: '', href: '', imageId: '' };

export default function HotLinksField({ disabled }: HotLinksFieldProps) {
  const { control } = useFormContext<SiteInfoFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: 'hotLinks' });

  return (
    <section aria-labelledby="site-info-hot-links-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="site-info-hot-links-title" className="text-base font-bold">
            پیوندهای برجسته
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">میان‌برهای نمایشی فروشگاه</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => append({ ...EMPTY_LINK })}
          disabled={disabled}
        >
          <Plus aria-hidden="true" /> افزودن پیوند
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          برای افزودن میان‌بر، روی «افزودن پیوند» بزنید.
        </div>
      ) : (
        <div className="space-y-3">
          {fields.map((field, index) => (
            <Card
              key={field.id}
              className="grid min-w-0 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(220px,1fr)_auto]"
            >
              <SiteInfoTextField
                name={`hotLinks.${index}.title`}
                label="عنوان"
                placeholder="مثال: ابزارهای شیرینی‌پزی"
                disabled={disabled}
              />
              <SiteInfoTextField
                name={`hotLinks.${index}.href`}
                label="پیوند"
                placeholder="/store"
                dir="ltr"
                disabled={disabled}
              />
              <div className="min-w-0">
                <Field.UploadImage
                  name={`hotLinks.${index}.imageId`}
                  label="تصویر"
                  helperText="تصویر میان‌بر را انتخاب کنید."
                  multiple={false}
                  disabled={disabled}
                />
              </div>
              <div className="flex items-end justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 text-destructive"
                  aria-label="حذف پیوند برجسته"
                  onClick={() => remove(index)}
                  disabled={disabled}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
