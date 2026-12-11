'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import JalaliDateField from '@/components/jalali-date-field';
import { faNumber } from '@/components/admin/admin-tokens';
import { VariantsBulkConfirmDialog } from './variants-bulk-confirm-dialog';
import { BulkApplyReportAlert } from './bulk-apply-report-alert';
import { BulkEditTargetsPanel } from './bulk-edit-targets-panel';
import { BulkEditPreview } from './bulk-edit-preview';
import { BulkDiscountTargets } from './bulk-discount-targets';
import { BulkDiscountFields } from './bulk-discount-fields';
import { BulkAttributeEditor } from './bulk-attribute-editor';

import type { useVariantsViewController } from './index.variants-view-controller';

type Model = ReturnType<typeof useVariantsViewController>;

type FieldInputProps = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'className'> & {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  helperText?: ReactNode;
  className?: string;
  inputClassName?: string;
};

function FieldInput({
  label,
  value,
  onValueChange,
  helperText,
  className,
  inputClassName,
  ...inputProps
}: FieldInputProps) {
  const id = useId();

  return (
    <div className={cn('flex min-w-0 flex-1 flex-col gap-1.5', className)}>
      <Label htmlFor={id} className="text-sm">
        {label}
      </Label>
      <Input
        {...inputProps}
        id={id}
        value={value}
        className={cn('h-10', inputClassName)}
        onChange={(event) => onValueChange(event.target.value)}
      />
      {helperText ? <p className="text-xs leading-5 text-muted-foreground">{helperText}</p> : null}
    </div>
  );
}

function FieldSelect({
  label,
  value,
  options,
  onValueChange,
  placeholder,
  disabled,
  className,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onValueChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  const selectedLabel = options.find((option) => option.value === value)?.label;

  return (
    <div className={cn('flex min-w-0 flex-1 flex-col gap-1.5', className)}>
      <Label htmlFor={id} className="text-sm">
        {label}
      </Label>
      <Select value={value} onValueChange={onValueChange} className="w-full">
        <SelectTrigger id={id} aria-label={label} disabled={disabled} className="h-10">
          <SelectValue>{selectedLabel ?? placeholder}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function BusyIcon() {
  return <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />;
}

/**
 * The three bulk-action dialogs: confirm-deactivate, group discount, group edit.
 *
 * Split out of `index.variants-view-view.tsx`, which was 1,199 lines — roughly a
 * fifth of it these modals, which have nothing to do with how a row is laid out.
 */
export function renderVariantsDialogs(model: Model) {
  const {
    bulkBusy,
    bulkConfirm,
    setBulkConfirm,
    bulkDiscountOpen,
    setBulkDiscountOpen,
    bulkDiscountTargets,
    setBulkDiscountTargets,
    bulkDiscountPercent,
    setBulkDiscountPercent,
    bulkDiscountFinalPrice,
    setBulkDiscountFinalPrice,
    bulkDiscountMode,
    setBulkDiscountMode,
    toggleBulkDiscountMode,
    bulkDiscountRoundTo,
    setBulkDiscountRoundTo,
    bulkDiscountLabel,
    setBulkDiscountLabel,
    bulkDiscountStartsAt,
    setBulkDiscountStartsAt,
    bulkDiscountEndsAt,
    setBulkDiscountEndsAt,
    bulkEditOpen,
    setBulkEditOpen,
    bulkEditTargets,
    setBulkEditTargets,
    bulkSiteTargets,
    setBulkSiteTargets,
    bulkEditActive,
    setBulkEditActive,
    bulkEditPriceMode,
    setBulkEditPriceMode,
    bulkEditPriceValue,
    setBulkEditPriceValue,
    bulkEditPriceRound,
    setBulkEditPriceRound,
    bulkEditQuantity,
    setBulkEditQuantity,
    bulkAttributeKey,
    setBulkAttributeKey,
    bulkAttributeValue,
    setBulkAttributeValue,
    bulkAttributeMultiple,
    setBulkAttributeMultiple,
    toggleBulkEditTarget,
    resetBulkEditForm,
    applyBulkEdit,
    previewBulkEdit,
    bulkEditPreview,
    setBulkEditPreview,
    bulkOperationId,
    bulkJob,
    bulkApplyReport,
    rollbackBulkOperation,
    retryFailedBulkJob,
    bulkPresetName,
    setBulkPresetName,
    bulkPresets,
    loadBulkPresets,
    saveBulkPreset,
    loadBulkPreset,
    selectedCount,
    toggleBulkDiscountTarget,
    applyBulkDiscount,
    applyBulkActive,
  } = model;

  const discountBusyClose = (open: boolean) => {
    if (!open && !bulkBusy) setBulkDiscountOpen(false);
  };
  const editBusyClose = (open: boolean) => {
    if (!open && !bulkBusy) setBulkEditOpen(false);
  };
  const previewReadyCount = bulkEditPreview.filter((row) => row.status === 'ready').length;
  const previewRejectedCount = bulkEditPreview.length - previewReadyCount;
  const activeStep = bulkEditPreview.length > 0 ? 1 : 0;

  return (
    <>
      <VariantsBulkConfirmDialog
        open={bulkConfirm !== null}
        busy={bulkBusy}
        selectedCount={selectedCount}
        onClose={() => setBulkConfirm(null)}
        onConfirm={() => applyBulkActive(false)}
        onLoadPresets={loadBulkPresets}
      />

      <Dialog open={bulkDiscountOpen} onOpenChange={discountBusyClose}>
        <DialogOverlay onClick={(event) => bulkBusy && event.preventDefault()} />
        <DialogContent
          aria-labelledby="bulk-discount-dialog-title"
          className="max-h-[calc(100dvh-24px)] max-w-4xl overflow-hidden p-0"
        >
          <div className="flex max-h-[calc(100dvh-24px)] min-h-0 flex-col">
            <div className="border-b px-4 py-4 sm:px-6">
              <DialogTitle id="bulk-discount-dialog-title">تخفیف گروهی انتخابی</DialogTitle>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
              <BulkApplyReportAlert report={bulkApplyReport} />
              <p className="text-sm text-muted-foreground">
                تخفیف روی {faNumber(selectedCount)} واریانت انتخاب‌شده اعمال می‌شود.
              </p>
              {bulkEditPreview.length > 0 ? (
                <Alert className="border-primary/30 bg-primary/5 text-foreground">
                  پیش‌نمایش آماده است: {faNumber(previewReadyCount)} مورد آماده و{' '}
                  {faNumber(previewRejectedCount)} مورد ردشده.
                </Alert>
              ) : null}
              <BulkDiscountTargets
                targets={bulkDiscountTargets}
                siteTargets={bulkSiteTargets}
                disabled={bulkBusy}
                onToggleTarget={toggleBulkDiscountTarget}
                onToggleSite={(key) => {
                  setBulkEditPreview([]);
                  setBulkSiteTargets((prev) =>
                    prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
                  );
                }}
              />

              <BulkDiscountFields
                percent={bulkDiscountPercent}
                finalPrice={bulkDiscountFinalPrice}
                roundTo={bulkDiscountRoundTo}
                label={bulkDiscountLabel}
                startsAt={bulkDiscountStartsAt}
                endsAt={bulkDiscountEndsAt}
                disabled={bulkBusy}
                onPercentChange={setBulkDiscountPercent}
                onFinalPriceChange={setBulkDiscountFinalPrice}
                onRoundToChange={setBulkDiscountRoundTo}
                onLabelChange={setBulkDiscountLabel}
                onStartsAtChange={setBulkDiscountStartsAt}
                onEndsAtChange={setBulkDiscountEndsAt}
                onClearSiteDiscount={() => {
                  setBulkDiscountPercent('0');
                  setBulkDiscountFinalPrice('');
                  setBulkDiscountTargets(['site']);
                }}
              />

              <BulkAttributeEditor
                attributeKey={bulkAttributeKey}
                attributeValue={bulkAttributeValue}
                multiple={bulkAttributeMultiple}
                disabled={bulkBusy}
                onKeyChange={(value) => {
                  setBulkEditPreview([]);
                  setBulkAttributeKey(value);
                }}
                onValueChange={(value) => {
                  setBulkEditPreview([]);
                  setBulkAttributeValue(value);
                }}
                onMultipleChange={setBulkAttributeMultiple}
              />
            </div>
            <div className="flex flex-col-reverse gap-2 border-t px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setBulkDiscountOpen(false)}
                disabled={bulkBusy}
              >
                انصراف
              </Button>
              <Button type="button" onClick={applyBulkDiscount} disabled={bulkBusy}>
                {bulkBusy ? <BusyIcon /> : null}
                اعمال تخفیف
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Comprehensive group edit: status / price / stock for the Padira site. */}
      <Dialog open={bulkEditOpen} onOpenChange={editBusyClose}>
        <DialogOverlay onClick={(event) => bulkBusy && event.preventDefault()} />
        <DialogContent
          aria-labelledby="bulk-edit-dialog-title"
          className="max-h-[calc(100dvh-24px)] max-w-6xl overflow-hidden p-0"
        >
          <div className="flex max-h-[calc(100dvh-24px)] min-h-0 flex-col">
            <div className="border-b px-4 py-4 sm:px-6">
              <DialogTitle id="bulk-edit-dialog-title">ویرایش گروهی واریانت‌ها</DialogTitle>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
              <ol className="grid grid-cols-3 gap-2" aria-label="مراحل ویرایش گروهی">
                {['انتخاب و تنظیم', 'بررسی پیش‌نمایش', 'اعمال نهایی'].map((label, index) => (
                  <li
                    key={label}
                    aria-current={index === activeStep ? 'step' : undefined}
                    className={cn(
                      'rounded-lg border px-2 py-2 text-center text-xs sm:text-sm',
                      index === activeStep
                        ? 'border-primary bg-primary/10 font-semibold text-primary'
                        : 'border-border text-muted-foreground',
                    )}
                  >
                    <span className="me-1.5 inline-flex size-5 items-center justify-center rounded-full bg-muted text-[11px]">
                      {faNumber(index + 1)}
                    </span>
                    {label}
                  </li>
                ))}
              </ol>

              <BulkApplyReportAlert report={bulkApplyReport} />
              <div className="space-y-1 rounded-lg border bg-muted/40 p-3">
                <p className="text-sm font-bold">
                  {faNumber(selectedCount)} واریانت انتخاب شده است
                </p>
                <p className="text-xs leading-5 text-muted-foreground">
                  فقط فیلدهای تکمیل‌شده تغییر می‌کنند و تغییرات در کاتالوگ سایت پادیرا ثبت می‌شود.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <FieldInput
                  label="نام preset"
                  value={bulkPresetName}
                  onValueChange={setBulkPresetName}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void saveBulkPreset()}
                  disabled={bulkBusy}
                  className="shrink-0"
                >
                  {bulkBusy ? <BusyIcon /> : null}
                  ذخیره preset
                </Button>
                <FieldSelect
                  label="بارگذاری preset"
                  value=""
                  onValueChange={loadBulkPreset}
                  options={bulkPresets.map((preset) => ({
                    value: preset.name,
                    label: preset.name,
                  }))}
                  placeholder="انتخاب preset"
                  className="sm:min-w-[180px]"
                />
              </div>

              {bulkOperationId || bulkJob ? (
                <Alert
                  role={bulkJob?.status === 'failed' ? 'alert' : 'status'}
                  className={cn(
                    bulkJob?.status === 'failed'
                      ? 'border-destructive/30 bg-destructive/5 text-foreground'
                      : 'border-primary/30 bg-primary/5 text-foreground',
                  )}
                >
                  {bulkJob
                    ? 'وضعیت عملیات: ' +
                      bulkJob.status +
                      '؛ ' +
                      (bulkJob.progress?.completed ?? 0) +
                      ' از ' +
                      (bulkJob.progress?.total ?? 0) +
                      ' انجام شده'
                    : 'عملیات گروهی ثبت شد و امکان rollback دارد.'}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {bulkJob?.status === 'failed' ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void retryFailedBulkJob()}
                        disabled={bulkBusy}
                      >
                        retry موارد ناموفق
                      </Button>
                    ) : null}
                    {bulkOperationId ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-amber-500 text-amber-700 hover:bg-amber-50"
                        onClick={() => void rollbackBulkOperation()}
                        disabled={bulkBusy}
                      >
                        rollback
                      </Button>
                    ) : null}
                  </div>
                </Alert>
              ) : null}

              <BulkEditTargetsPanel
                siteTargets={bulkSiteTargets}
                platformTargets={bulkEditTargets}
                busy={bulkBusy}
                onToggleSite={(key) => {
                  setBulkEditPreview([]);
                  setBulkSiteTargets((prev) =>
                    prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
                  );
                }}
                onTogglePlatform={toggleBulkEditTarget}
              />

              <FieldSelect
                label="وضعیت"
                value={bulkEditActive}
                onValueChange={(value) => {
                  setBulkEditPreview([]);
                  setBulkEditActive(value as 'none' | 'activate' | 'deactivate');
                }}
                options={[
                  { value: 'none', label: 'بدون تغییر' },
                  { value: 'activate', label: 'فعال شود' },
                  { value: 'deactivate', label: 'غیرفعال شود' },
                ]}
                disabled={bulkBusy}
                className="w-full"
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FieldSelect
                  label="نوع تغییر قیمت"
                  value={bulkEditPriceMode}
                  onValueChange={(value) => {
                    setBulkEditPreview([]);
                    setBulkEditPriceMode(value as 'set' | 'increase' | 'decrease');
                  }}
                  options={[
                    { value: 'set', label: 'قیمت ثابت (تومان)' },
                    { value: 'increase', label: 'افزایش درصدی' },
                    { value: 'decrease', label: 'کاهش درصدی' },
                  ]}
                  disabled={bulkBusy}
                  className="w-full"
                />
                <FieldInput
                  label={bulkEditPriceMode === 'set' ? 'قیمت جدید (تومان)' : 'درصد تغییر'}
                  value={bulkEditPriceValue}
                  onValueChange={(value) => {
                    setBulkEditPreview([]);
                    setBulkEditPriceValue(value);
                  }}
                  disabled={bulkBusy}
                  helperText={
                    bulkEditPriceMode === 'set'
                      ? 'خالی = بدون تغییر قیمت'
                      : 'از قیمت فعلی هر واریانت'
                  }
                  inputMode="decimal"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FieldInput
                  label="رند کردن قیمت"
                  value={bulkEditPriceRound}
                  onValueChange={(value) => {
                    setBulkEditPreview([]);
                    setBulkEditPriceRound(value);
                  }}
                  disabled={bulkBusy || bulkEditPriceMode === 'set'}
                  helperText="برای تغییر درصدی؛ مثلا ۱۰۰۰ تومان"
                  inputMode="numeric"
                />
                <FieldInput
                  label="موجودی اصلی جدید"
                  value={bulkEditQuantity}
                  onValueChange={(value) => {
                    setBulkEditPreview([]);
                    setBulkEditQuantity(value);
                  }}
                  disabled={bulkBusy}
                  helperText="خالی = بدون تغییر. موجودی اصلی فقط در دفتر موجودی سایت ثبت می‌شود."
                  inputMode="decimal"
                />
              </div>

              <section className="space-y-3 rounded-xl border border-secondary/30 bg-secondary/5 p-3 sm:p-4">
                <h3 className="text-sm font-semibold">تخفیف گروهی</h3>
                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div
                    role="group"
                    aria-label="نوع تخفیف"
                    className="inline-flex self-start rounded-lg border bg-background p-1 sm:self-end"
                  >
                    <Button
                      type="button"
                      size="sm"
                      variant={bulkDiscountMode === 'percent' ? 'default' : 'ghost'}
                      aria-pressed={bulkDiscountMode === 'percent'}
                      onClick={() => toggleBulkDiscountMode('percent')}
                      disabled={bulkBusy}
                    >
                      درصد
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={bulkDiscountMode === 'finalPrice' ? 'default' : 'ghost'}
                      aria-pressed={bulkDiscountMode === 'finalPrice'}
                      onClick={() => toggleBulkDiscountMode('finalPrice')}
                      disabled={bulkBusy}
                    >
                      قیمت
                    </Button>
                  </div>
                  <FieldInput
                    label={bulkDiscountMode === 'percent' ? 'درصد تخفیف' : 'قیمت نهایی تخفیف'}
                    value={bulkDiscountPercent}
                    onValueChange={(value) => {
                      setBulkEditPreview([]);
                      setBulkDiscountPercent(value);
                    }}
                    disabled={bulkBusy || bulkDiscountMode !== 'percent'}
                    inputMode="decimal"
                  />
                  <FieldInput
                    label={
                      bulkDiscountMode === 'finalPrice'
                        ? 'قیمت نهایی تخفیف'
                        : 'قیمت نهایی (با انتخاب قیمت)'
                    }
                    value={bulkDiscountFinalPrice}
                    onValueChange={(value) => {
                      setBulkEditPreview([]);
                      setBulkDiscountFinalPrice(value);
                    }}
                    disabled={bulkBusy || bulkDiscountMode !== 'finalPrice'}
                    inputMode="decimal"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="border-destructive text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      setBulkDiscountMode('percent');
                      setBulkDiscountPercent('0');
                      setBulkDiscountFinalPrice('');
                      setBulkEditTargets(['site']);
                      setBulkEditPreview([]);
                    }}
                    disabled={bulkBusy}
                  >
                    حذف تخفیف سایت
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FieldInput
                    label="رند تخفیف"
                    value={bulkDiscountRoundTo}
                    onValueChange={(value) => {
                      setBulkEditPreview([]);
                      setBulkDiscountRoundTo(value);
                    }}
                    disabled={bulkBusy || Boolean(bulkDiscountFinalPrice.trim())}
                    inputMode="numeric"
                  />
                  <FieldInput
                    label="برچسب تخفیف"
                    value={bulkDiscountLabel}
                    onValueChange={(value) => {
                      setBulkEditPreview([]);
                      setBulkDiscountLabel(value);
                    }}
                    disabled={bulkBusy}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <JalaliDateField
                    label="شروع تخفیف"
                    withTime
                    value={bulkDiscountStartsAt}
                    onChange={(value) => (setBulkEditPreview([]), setBulkDiscountStartsAt(value))}
                    disabled={bulkBusy}
                    fullWidth
                  />
                  <JalaliDateField
                    label="پایان تخفیف"
                    withTime
                    value={bulkDiscountEndsAt}
                    onChange={(value) => (setBulkEditPreview([]), setBulkDiscountEndsAt(value))}
                    disabled={bulkBusy}
                    fullWidth
                  />
                </div>
                <Alert className="border-primary/30 bg-primary/5 text-foreground">
                  فقط یکی از درصد یا قیمت نهایی را وارد کنید. سیستم در پیش‌نمایش قیمت پایه، مبلغ
                  تخفیف و قیمت نهایی هر واریانت را جداگانه نشان می‌دهد و محدودیت مقصد انتخابی را قبل
                  از اعمال بررسی می‌کند.
                </Alert>
              </section>

              <BulkEditPreview rows={bulkEditPreview} />
            </div>
            <div className="flex flex-col-reverse gap-2 border-t px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setBulkEditOpen(false);
                  resetBulkEditForm();
                }}
                disabled={bulkBusy}
              >
                انصراف
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void previewBulkEdit()}
                disabled={bulkBusy}
              >
                {bulkBusy ? <BusyIcon /> : null}
                پیش‌نمایش تغییرات
              </Button>
              <Button
                type="button"
                onClick={applyBulkEdit}
                disabled={bulkBusy || bulkEditPreview.length === 0}
              >
                {bulkBusy ? <BusyIcon /> : null}
                اعمال تغییرات
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
