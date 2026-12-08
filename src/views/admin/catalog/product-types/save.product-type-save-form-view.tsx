'use client';

import { JSX } from 'react';
import { Form, Field } from '@/components/hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import AIProductTypeChatDialog from './components/llm-text';
import Orderly from '@/components/orderly';
import ColorValuesEditor from './components/ColorValuesEditor';
import {
  ATTRIBUTE_KIND_VALUES,
  ATTRIBUTE_KIND_LABEL,
  productTypeSchema,
  createEmptyAttribute,
} from './product-type-helpers';

import type { useProductTypeSaveFormController } from './save.product-type-save-form-controller';

type Model = ReturnType<typeof useProductTypeSaveFormController>;

export function renderProductTypeSaveForm(model: Model) {
  const {
    productTypesData,
    formError,
    llm,
    setLLM,
    open,
    handleClick,
    handleClose,
    methods,
    control,
    isSubmitting,
    attributeValues,
    fields,
    append,
    remove,
    isUpdate,
    onSubmit,
  } = model;

  return (
    <div className="mx-auto w-full max-w-6xl py-8">
      <Form methods={methods as any} onSubmit={onSubmit}>
        <div className="space-y-5">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                {isUpdate ? 'ویرایش نوع محصول' : 'ایجاد نوع محصول'}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                ویژگی‌های لازم برای لوازم قنادی را یک‌بار تعریف کنید تا در محصولات آماده استفاده
                شوند.
              </p>
            </div>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="animate-spin" /> : null}
              {isSubmitting ? 'در حال ذخیره...' : isUpdate ? 'ذخیره تغییرات' : 'ایجاد نوع محصول'}
            </Button>
          </header>

          {formError ? (
            <Alert className="border-destructive/30 bg-destructive/5 text-destructive">
              {formError}
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>اطلاعات پایه</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(12rem,1fr)]">
              <Field.Text name="name" label="نام نوع محصول *" />
              <Field.Text
                name="version"
                label="نسخه"
                inputProps={{ inputMode: 'numeric', pattern: '\\d*', dir: 'ltr' }}
                helperText="در صورت خالی بودن مقدار ۱ در نظر گرفته می‌شود"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>ویژگی‌ها</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    مثل وزن، رنگ، جنس یا تعداد برای مواد اولیه و ابزار قنادی.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <DropdownMenu
                    open={open}
                    onOpenChange={(next) => {
                      if (!next) handleClose();
                    }}
                  >
                    <DropdownMenuTrigger
                      id="attribute-add-button"
                      className="inline-flex h-9 items-center justify-center gap-2 rounded-md border bg-background px-4 text-sm font-medium shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={handleClick}
                    >
                      <Plus />
                      افزودن ویژگی
                    </DropdownMenuTrigger>
                    <DropdownMenuContent id="attribute-add-menu" align="end">
                      {ATTRIBUTE_KIND_VALUES.map((kind) => (
                        <DropdownMenuItem
                          key={kind}
                          onClick={() => {
                            handleClose();
                            append(createEmptyAttribute(kind));
                          }}
                        >
                          {ATTRIBUTE_KIND_LABEL[kind]}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button type="button" variant="secondary" onClick={() => setLLM(true)}>
                    <Sparkles />
                    هوش مصنوعی
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {fields.length === 0 ? (
                <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  هنوز هیچ ویژگی‌ای اضافه نشده است.
                </p>
              ) : null}

              <div className="space-y-3">
                {fields.map((field, index) => {
                  const current = attributeValues?.[index];
                  const kind = current?.kind ?? 'text';
                  const showEnumValues = kind === 'enum' || kind === 'multi-enum';
                  const showNumericFields = kind === 'number';
                  const showRegex = kind === 'text';
                  const showColorValues = kind === 'color';

                  return (
                    <Orderly
                      key={field.id}
                      buttonProps={{
                        variant: 'contained',
                        children: field.label || `ویژگی #${index + 1}`,
                      }}
                    >
                      <div className="space-y-4 p-1">
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => remove(index)}
                          >
                            <Trash2 />
                            حذف
                          </Button>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                          <Field.Text
                            name={`attributes.${index}.key`}
                            label="شناسه ویژگی *"
                            inputProps={{ dir: 'ltr' }}
                          />
                          <Field.Text name={`attributes.${index}.label`} label="برچسب ویژگی *" />
                        </div>

                        {showEnumValues ? (
                          <Field.Text
                            name={`attributes.${index}.enumValuesText`}
                            label="گزینه‌ها"
                            multiline
                            minRows={3}
                            maxRows={12}
                            helperText="هر گزینه را در یک خط جداگانه وارد کنید"
                          />
                        ) : null}

                        {showNumericFields ? (
                          <div className="grid gap-4 md:grid-cols-3">
                            <Field.Text
                              name={`attributes.${index}.min`}
                              label="حداقل"
                              inputProps={{ inputMode: 'decimal', dir: 'ltr' }}
                            />
                            <Field.Text
                              name={`attributes.${index}.max`}
                              label="حداکثر"
                              inputProps={{ inputMode: 'decimal', dir: 'ltr' }}
                            />
                            <Field.Text
                              name={`attributes.${index}.unit`}
                              label="واحد اندازه‌گیری"
                            />
                          </div>
                        ) : null}

                        {showRegex ? (
                          <Field.Text
                            name={`attributes.${index}.regex`}
                            label="الگوی مجاز (Regex)"
                            helperText="در صورت نیاز، الگوی مجاز برای مقدار را وارد کنید"
                            inputProps={{ dir: 'ltr' }}
                          />
                        ) : null}

                        {showColorValues ? (
                          <ColorValuesEditor control={control} attributeIndex={index} />
                        ) : null}

                        <Separator />

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <Field.Switch name={`attributes.${index}.required`} label="فیلد اجباری" />
                          <Field.Switch name={`attributes.${index}.variant`} label="مؤلفۀ متغیر" />
                          <Field.Switch
                            name={`attributes.${index}.filterable`}
                            label="قابل فیلتر"
                          />
                          <Field.Switch
                            name={`attributes.${index}.searchable`}
                            label="قابل جست‌وجو"
                          />
                        </div>
                      </div>
                    </Orderly>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <AIProductTypeChatDialog
          title="ذخیره نوع محصول با هوش مصنوعی"
          open={llm}
          onClose={() => setLLM(false)}
          append={append}
          remove={remove}
          createEmptyAttribute={() => append(createEmptyAttribute())}
          schema={productTypeSchema}
          productTypesData={productTypesData}
        />
      </Form>
    </div>
  );
}
