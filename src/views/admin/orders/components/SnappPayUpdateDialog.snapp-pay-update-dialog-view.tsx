'use client';

import {
  ChevronDown,
  Plus,
  ReceiptText,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
} from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { formatToman } from '../constants';
import { toNonNegativeInt, toPositiveInt } from './snapppay-update-helpers';
import type { useSnappPayUpdateDialogController } from './SnappPayUpdateDialog.snapp-pay-update-dialog-controller';

type Model = ReturnType<typeof useSnappPayUpdateDialogController>;

const CONTROL_CLASS = 'h-10';

function Field({
  label,
  value,
  onChange,
  type = 'text',
  invalid = false,
  dir,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: 'text' | 'number';
  invalid?: boolean;
  dir?: 'ltr' | 'rtl';
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        className={`${CONTROL_CLASS} ${invalid ? 'border-destructive focus-visible:ring-destructive/30' : ''}`}
        value={value}
        type={type}
        dir={dir}
        aria-invalid={invalid}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function renderSnappPayUpdateDialog(model: Model) {
  const {
    open,
    isSubmitting,
    onClose,
    draft,
    setDraft,
    showAdvanced,
    setShowAdvanced,
    firstCart,
    summary,
    validationError,
    setCart,
    addItem,
    removeItem,
    updateItem,
    handleSubmit,
    reduction,
    amountValid,
    amountTone,
  } = model;
  const amountCardClass =
    amountTone === 'success' ? 'border-success/40 bg-success/5' : 'border-warning/40 bg-warning/5';

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isSubmitting && onClose()}>
      <DialogOverlay />
      <DialogContent className="max-w-4xl p-0">
        <div className="border-b px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <ReceiptText aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <DialogTitle>ویرایش فاکتور اسنپ‌پی</DialogTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                اقلام و مبالغ سبد را اصلاح کنید؛ مبلغ نهایی باید کمتر از مبلغ اولیه باشد.
              </p>
            </div>
          </div>
        </div>

        <div className="max-h-[68vh] space-y-5 overflow-y-auto p-6">
          <Alert className="border-warning/40 bg-warning/10 text-warning-foreground">
            آپدیت اسنپ‌پی برگشت‌ناپذیر است. قبل از ارسال، مقادیر را دقیق بررسی کنید.
          </Alert>

          <Card className={`rounded-lg ${amountCardClass}`}>
            <CardContent className="grid gap-4 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">مبلغ اولیه</p>
                <p
                  className={`font-bold ${amountValid ? 'text-muted-foreground line-through' : ''}`}
                >
                  {formatToman(summary.originalAmountToman)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">جمع سبد</p>
                <p className="font-bold">{formatToman(summary.cartsTotalToman)}</p>
              </div>
              <div className="flex items-end justify-between gap-2 sm:items-center">
                <div>
                  <p className="text-xs text-muted-foreground">مبلغ نهایی آپدیت</p>
                  <p
                    className={`text-xl font-black ${amountTone === 'success' ? 'text-success-foreground' : 'text-warning-foreground'}`}
                  >
                    {formatToman(summary.amountToman)}
                  </p>
                </div>
                {reduction > 0 && amountValid ? (
                  <Badge variant="outline" className="border-success/40 text-success-foreground">
                    <TrendingDown className="size-3" aria-hidden="true" />
                    {formatToman(reduction)} کاهش
                  </Badge>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {firstCart ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold">اقلام سبد</h3>
                  <Badge variant="secondary">{firstCart.cartItems.length}</Badge>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={addItem}>
                  <Plus aria-hidden="true" />
                  افزودن آیتم
                </Button>
              </div>

              {firstCart.cartItems.map((item, index) => {
                const rowTotal =
                  toPositiveInt(item.count, 1) * toNonNegativeInt(item.amountToman, 0);
                return (
                  <Card key={index} className="rounded-lg">
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start gap-2">
                        <span className="mt-1 grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-sm font-bold text-primary">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <Field
                            label="نام کالا"
                            value={item.name}
                            invalid={!item.name.trim()}
                            onChange={(value) => updateItem(index, { name: value })}
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title={
                            firstCart.cartItems.length <= 1
                              ? 'حداقل یک آیتم باید بماند'
                              : 'حذف آیتم'
                          }
                          disabled={firstCart.cartItems.length <= 1}
                          onClick={() => removeItem(index)}
                        >
                          <Trash2 className="size-4 text-destructive" aria-hidden="true" />
                        </Button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(8rem,1fr)]">
                        <Field
                          label="تعداد"
                          value={item.count}
                          type="number"
                          dir="ltr"
                          onChange={(value) =>
                            updateItem(index, { count: toPositiveInt(value, 1) })
                          }
                        />
                        <Field
                          label="مبلغ واحد (تومان)"
                          value={item.amountToman}
                          type="number"
                          dir="ltr"
                          onChange={(value) =>
                            updateItem(index, { amountToman: toNonNegativeInt(value, 0) })
                          }
                        />
                        <div className="flex min-h-10 items-end justify-between gap-2 rounded-md bg-muted/50 px-3 py-2">
                          <span className="text-xs text-muted-foreground">جمع ردیف</span>
                          <span className="text-sm font-bold">{formatToman(rowTotal)}</span>
                        </div>
                      </div>

                      {showAdvanced ? (
                        <div className="grid gap-3 border-t pt-3 sm:grid-cols-3">
                          <Field
                            label="شناسه آیتم"
                            value={item.id}
                            onChange={(value) => updateItem(index, { id: value })}
                            dir="ltr"
                          />
                          <Field
                            label="دسته‌بندی"
                            value={item.category}
                            invalid={!item.category.trim()}
                            onChange={(value) => updateItem(index, { category: value })}
                          />
                          <Field
                            label="کمیسیون"
                            value={item.commissionType}
                            type="number"
                            dir="ltr"
                            onChange={(value) =>
                              updateItem(index, { commissionType: toPositiveInt(value, 100) })
                            }
                          />
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                );
              })}

              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowAdvanced((value) => !value)}
                className="justify-start text-muted-foreground"
              >
                <SlidersHorizontal aria-hidden="true" />
                تنظیمات پیشرفته سبد
                <ChevronDown
                  className={`size-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </Button>

              {showAdvanced ? (
                <Card className="rounded-lg">
                  <CardHeader>
                    <CardTitle className="text-base">جزئیات مبلغ و سبد</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Field
                      label="شناسه سبد"
                      value={firstCart.cartId}
                      onChange={(value) => setCart((cart) => ({ ...cart, cartId: value }))}
                      dir="ltr"
                    />
                    <Field
                      label="هزینه ارسال (تومان)"
                      value={firstCart.shippingAmountToman}
                      type="number"
                      dir="ltr"
                      onChange={(value) =>
                        setCart((cart) => ({
                          ...cart,
                          shippingAmountToman: toNonNegativeInt(value, 0),
                        }))
                      }
                    />
                    <Field
                      label="مالیات (تومان)"
                      value={firstCart.taxAmountToman}
                      type="number"
                      dir="ltr"
                      onChange={(value) =>
                        setCart((cart) => ({ ...cart, taxAmountToman: toNonNegativeInt(value, 0) }))
                      }
                    />
                    <Field
                      label="تخفیف (تومان)"
                      value={draft.discountAmountToman}
                      type="number"
                      dir="ltr"
                      onChange={(value) =>
                        setDraft((current) => ({
                          ...current,
                          discountAmountToman: toNonNegativeInt(value, 0),
                        }))
                      }
                    />
                    <Field
                      label="منبع خارجی (تومان)"
                      value={draft.externalSourceAmountToman}
                      type="number"
                      dir="ltr"
                      onChange={(value) =>
                        setDraft((current) => ({
                          ...current,
                          externalSourceAmountToman: toNonNegativeInt(value, 0),
                        }))
                      }
                    />
                  </CardContent>
                  <div className="px-6 pb-6">
                    <Alert className="border-primary/30 bg-primary/5 text-foreground">
                      هزینه ارسال و مالیات در فیلدهای مستقل اسنپ‌پی ارسال می‌شوند و جزو اقلام محصول
                      نیستند.
                    </Alert>
                  </div>
                </Card>
              ) : null}
            </div>
          ) : null}

          {validationError ? (
            <Alert className="border-destructive/40 bg-destructive/10 text-destructive">
              {validationError}
            </Alert>
          ) : null}
        </div>

        <Separator />
        <div className="flex flex-col-reverse gap-2 px-6 pb-6 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            انصراف
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || Boolean(validationError)}
          >
            ثبت آپدیت اسنپ‌پی
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
