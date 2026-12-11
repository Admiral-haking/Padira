'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { SiteInfoFormValues } from '../site-info-form';
import { SiteInfoTextField } from './site-info-control';

interface PhonesFieldProps {
  disabled?: boolean;
}

export default function PhonesField({ disabled }: PhonesFieldProps) {
  const { control } = useFormContext<SiteInfoFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: 'phones' });

  return (
    <section aria-labelledby="site-info-phones-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="site-info-phones-title" className="text-base font-bold">
            شماره‌های تماس
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">راه‌های ارتباطی فروشگاه پادیرا</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => append({ label: '', number: '' })}
          disabled={disabled}
        >
          <Plus aria-hidden="true" /> افزودن شماره
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          هنوز شماره‌ای ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-3">
          {fields.map((field, index) => (
            <Card
              key={field.id}
              className="grid min-w-0 gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              <SiteInfoTextField
                name={`phones.${index}.label`}
                label="عنوان"
                placeholder="مثال: پشتیبانی فروشگاه"
                disabled={disabled}
              />
              <SiteInfoTextField
                name={`phones.${index}.number`}
                label="شماره تماس"
                placeholder="مثال: 021-12345678"
                dir="ltr"
                disabled={disabled}
              />
              <div className="flex items-end justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 text-destructive"
                  aria-label="حذف شماره"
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
