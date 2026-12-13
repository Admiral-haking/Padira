'use client';

import { useId } from 'react';
import { Controller, type Control, type FieldPath } from 'react-hook-form';
import {
  ArrowDown,
  ArrowUp,
  Info,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

import type { SiteConfigFormValues } from '../site-config-form';
import type { useTemplateCardController } from './sms-templates-field.template-card-controller';

type Model = ReturnType<typeof useTemplateCardController>;

function TemplateTextField({
  control,
  name,
  label,
  helperText,
  placeholder,
  disabled,
  multiline = false,
}: {
  control: Control<SiteConfigFormValues>;
  name: string;
  label: string;
  helperText?: string;
  placeholder?: string;
  disabled?: boolean;
  multiline?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <Controller
      control={control}
      name={name as FieldPath<SiteConfigFormValues>}
      disabled={disabled}
      render={({ field, fieldState }) => {
        const error = fieldState.error?.message;
        const commonProps = {
          id,
          name: field.name,
          value: String(field.value ?? ''),
          onBlur: field.onBlur,
          ref: field.ref,
          disabled: disabled || field.disabled,
          placeholder,
          'aria-invalid': Boolean(error),
          'aria-describedby': error ? errorId : undefined,
          className: error ? 'border-destructive focus-visible:ring-destructive/20' : undefined,
        };

        return (
          <div className="min-w-0 space-y-2">
            <Label htmlFor={id}>{label}</Label>
            {multiline ? (
              <Textarea
                {...commonProps}
                rows={3}
                onChange={(event) => field.onChange(event.target.value)}
              />
            ) : (
              <Input
                {...commonProps}
                dir="ltr"
                onChange={(event) => field.onChange(event.target.value)}
              />
            )}
            {helperText ? <p className="text-xs leading-6 text-muted-foreground">{helperText}</p> : null}
            {error ? (
              <p id={errorId} className="text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        );
      }}
    />
  );
}

export function renderTemplateCard(model: Model) {
  const {
    preset,
    disabled,
    control,
    variablesName,
    templateField,
    messageField,
    Icon,
    fields,
    move,
    remove,
    isActive,
    availableOptions,
    handleInsertValue,
    handleApplyRecommended,
    previewPairs,
  } = model;
  const defaultExpanded = isActive || preset.kind === 'loginCode';

  return (
    <Card
      className={cn(
        'h-full gap-0 overflow-hidden rounded-xl border p-0 shadow-none',
        isActive ? 'border-success/50 bg-success/[0.02]' : 'border-border',
      )}
    >
      <Accordion
        type="single"
        collapsible
        defaultValue={defaultExpanded ? 'template' : undefined}
        className="w-full"
      >
        <AccordionItem value="template" className="border-b-0">
          <AccordionTrigger className="px-4 py-4 text-right hover:no-underline">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-full',
                  isActive ? 'bg-success/10 text-success' : 'bg-primary/10 text-primary',
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 flex-1 space-y-1 text-start">
                <span className="block text-sm font-bold text-foreground">{preset.title}</span>
                <span className="block text-xs leading-5 text-muted-foreground">{preset.summary}</span>
              </span>
              <Badge
                variant="outline"
                className={cn(
                  'shrink-0',
                  isActive ? 'border-success/40 text-success' : 'text-muted-foreground',
                )}
              >
                {isActive ? 'فعال' : 'غیرفعال'}
              </Badge>
            </div>
          </AccordionTrigger>

          <AccordionContent className="px-4">
            <div className="space-y-4">
              {preset.helperText ? (
                <Alert className="border-primary/20 bg-primary/[0.04] leading-7 text-muted-foreground">
                  <Info aria-hidden="true" className="me-2 inline size-4 align-[-3px]" />
                  {preset.helperText}
                </Alert>
              ) : null}

              <section className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <h4 className="text-sm font-bold">
                  راهنمای متغیرها — پیش از قراردادن در متن قالب
                </h4>
                <div className="space-y-1.5">
                  {preset.fields.map((field) => (
                    <p key={field.key} className="text-xs leading-6 text-muted-foreground">
                      <code dir="ltr" className="font-mono font-bold text-foreground">
                        {'{' + field.key + '}'}</code>
                      {' — '}
                      {field.description ?? field.label}
                      {field.sample ? `؛ نمونه: ${field.sample}` : ''}
                    </p>
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold">داده‌های قابل استفاده</h4>
                  <p className="text-xs leading-6 text-muted-foreground">
                    روی هر مورد کلیک کنید تا به انتهای فهرست پارامترها اضافه شود.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {preset.fields.map((field) => (
                    <Button
                      key={field.key}
                      type="button"
                      size="sm"
                      variant={field.optional ? 'outline' : 'secondary'}
                      title={[
                        field.label,
                        field.description,
                        field.sample ? `مثال: ${field.sample}` : undefined,
                      ]
                        .filter(Boolean)
                        .join(' — ')}
                      onClick={() => handleInsertValue(field.key)}
                      disabled={disabled}
                      className="h-8"
                    >
                      {field.label}
                    </Button>
                  ))}
                </div>
              </section>

              <TemplateTextField
                control={control}
                name={templateField}
                label="نام قالب در Ghasedak"
                placeholder="مثال: OrderConfirmation"
                helperText="دقیقا مطابق نامی که در داشبورد Ghasedak ثبت کرده‌اید."
                disabled={disabled}
              />

              {preset.kind === 'loginCode' ? (
                <Alert className="border-success/30 bg-success/5 text-muted-foreground">
                  <span className="text-xs leading-6">
                    فقط <b>param1 = code</b> (کد ۶ رقمی) را بچینید. در متن قالب قاصدک، از خود
                    پارامتر استفاده کنید: <span dir="ltr">@padira #%param1%</span>؛ پارامتر دوم لازم
                    نیست و مقدار param1 فقط عدد ۶ رقمی است.
                  </span>
                </Alert>
              ) : null}

              {preset.kind !== 'loginCode' && preset.kind !== 'walkInWelcome' ? (
                <TemplateTextField
                  control={control}
                  name={messageField}
                  label="متن پیامک تکی (بدون OTP)"
                  placeholder="مثال: سفارش {order} ثبت شد."
                  helperText="متغیرها را با {نام‌داده} بنویسید. اگر متن وارد شود، از پیامک تکی استفاده می‌شود؛ در غیر این صورت قالب قدیمی قاصدک به کار می‌رود."
                  multiline
                  disabled={disabled}
                />
              ) : null}

              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <h4 className="text-sm font-semibold">ترتیب پارامترها (param1, param2, ...)</h4>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={handleApplyRecommended}
                  disabled={disabled || !preset.recommendedOrder?.length}
                >
                  <Sparkles aria-hidden="true" />
                  اعمال ترتیب پیشنهادی
                </Button>
              </div>

              <div className="space-y-3">
                {fields.length === 0 ? (
                  <div className="space-y-3 rounded-lg border border-dashed p-4 text-center">
                    <p className="text-sm text-muted-foreground">هنوز پارامتری چیده نشده است.</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleInsertValue(preset.recommendedOrder?.[0] ?? preset.fields[0]?.key ?? '')
                      }
                      disabled={disabled}
                    >
                      <Plus aria-hidden="true" />
                      افزودن اولین پارامتر
                    </Button>
                  </div>
                ) : (
                  fields.map((field, index) => {
                    const fieldName = `${variablesName}.${index}.value`;
                    const listId = `sms-template-options-${preset.kind}-${index}`;

                    return (
                      <div key={field.id} className="space-y-3 rounded-lg border bg-background p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge variant="secondary">param{index + 1}</Badge>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              title="انتقال به بالا"
                              aria-label="انتقال به بالا"
                              onClick={() => move(index, index - 1)}
                              disabled={disabled || index === 0}
                            >
                              <ArrowUp aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              title="انتقال به پایین"
                              aria-label="انتقال به پایین"
                              onClick={() => move(index, index + 1)}
                              disabled={disabled || index === fields.length - 1}
                            >
                              <ArrowDown aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              title="حذف پارامتر"
                              aria-label="حذف پارامتر"
                              onClick={() => remove(index)}
                              disabled={disabled}
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor={listId}>نام داده</Label>
                          <Controller
                            control={control}
                            name={fieldName as FieldPath<SiteConfigFormValues>}
                            disabled={disabled}
                            render={({ field: controlField, fieldState }) => (
                              <div className="space-y-2">
                                <Input
                                  id={listId}
                                  name={controlField.name}
                                  value={String(controlField.value ?? '')}
                                  onChange={(event) => controlField.onChange(event.target.value)}
                                  onBlur={controlField.onBlur}
                                  ref={controlField.ref}
                                  placeholder="مثال: total"
                                  list={`${listId}-suggestions`}
                                  dir="ltr"
                                  disabled={disabled || controlField.disabled}
                                  aria-invalid={Boolean(fieldState.error)}
                                  className={
                                    fieldState.error
                                      ? 'border-destructive focus-visible:ring-destructive/20'
                                      : undefined
                                  }
                                />
                                <datalist id={`${listId}-suggestions`}>
                                  {availableOptions.map((option) => (
                                    <option key={option} value={option} />
                                  ))}
                                </datalist>
                                {fieldState.error?.message ? (
                                  <p className="text-xs text-destructive" role="alert">
                                    {fieldState.error.message}
                                  </p>
                                ) : null}
                              </div>
                            )}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleInsertValue()}
                disabled={disabled}
              >
                <Plus aria-hidden="true" />
                افزودن پارامتر جدید
              </Button>

              <section className="space-y-2">
                <p className="text-xs text-muted-foreground">پیش‌نمایش مقداردهی:</p>
                <div className="rounded-lg border bg-muted/20 p-3">
                  {previewPairs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      paramها پس از افزودن نمایش داده می‌شوند.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {previewPairs.map((pair) => (
                        <div
                          key={pair.key}
                          className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3"
                        >
                          <Badge variant="secondary">{pair.key}</Badge>
                          <span dir="ltr" className="break-all text-start text-sm">
                            {pair.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}
