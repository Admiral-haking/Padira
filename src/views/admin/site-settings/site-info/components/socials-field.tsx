'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { SiteInfoFormValues } from '../site-info-form';
import { PLATFORM_ALIAS } from '@/layout/components/socials';
import { SiteInfoTextField } from './site-info-control';

interface SocialsFieldProps {
  disabled?: boolean;
}

export default function SocialsField({ disabled }: SocialsFieldProps) {
  const { control } = useFormContext<SiteInfoFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: 'socials' });
  const platforms = Object.keys(PLATFORM_ALIAS).map((platform) => ({
    value: platform,
    label: platform,
  }));

  return (
    <section aria-labelledby="site-info-socials-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="site-info-socials-title" className="text-base font-bold">
            شبکه‌های اجتماعی
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">پیوندهای رسمی پادیرا</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => append({ platform: '', url: '' })}
          disabled={disabled}
        >
          <Plus aria-hidden="true" /> افزودن پیوند
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          پیوندی ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-3">
          {fields.map((field, index) => (
            <Card
              key={field.id}
              className="grid min-w-0 gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]"
            >
              <SiteInfoTextField
                name={`socials.${index}.platform`}
                label="شبکه"
                options={platforms}
                disabled={disabled}
              />
              <SiteInfoTextField
                name={`socials.${index}.url`}
                label="نشانی پیوند"
                placeholder="https://"
                dir="ltr"
                disabled={disabled}
              />
              <div className="flex items-end justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 text-destructive"
                  aria-label="حذف پیوند شبکه اجتماعی"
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
