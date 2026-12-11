'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { SiteInfoFormValues } from '../site-info-form';
import { SiteInfoTextField } from './site-info-control';

interface AddressesFieldProps {
  disabled?: boolean;
}

export default function AddressesField({ disabled }: AddressesFieldProps) {
  const { control } = useFormContext<SiteInfoFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: 'addresses' });

  return (
    <section aria-labelledby="site-info-addresses-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="site-info-addresses-title" className="text-base font-bold">
            نشانی‌های فروشگاه
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">نشانی شعبه یا محل تحویل حضوری</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => append({ label: '', address: '' })}
          disabled={disabled}
        >
          <Plus aria-hidden="true" /> افزودن نشانی
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          هنوز نشانی‌ای ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-3">
          {fields.map((field, index) => (
            <Card
              key={field.id}
              className="grid min-w-0 gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]"
            >
              <SiteInfoTextField
                name={`addresses.${index}.label`}
                label="عنوان"
                placeholder="مثال: فروشگاه مرکزی"
                disabled={disabled}
              />
              <SiteInfoTextField
                name={`addresses.${index}.address`}
                label="نشانی کامل"
                multiline
                minRows={2}
                disabled={disabled}
              />
              <div className="flex items-end justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 text-destructive"
                  aria-label="حذف نشانی"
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
