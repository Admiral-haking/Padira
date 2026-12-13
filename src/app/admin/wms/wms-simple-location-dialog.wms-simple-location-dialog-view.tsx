'use client';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { locationTypes, sizes } from './wms-simple-location-dialog';
import type { useWmsSimpleLocationDialogController } from './wms-simple-location-dialog.wms-simple-location-dialog-controller';

type Model = ReturnType<typeof useWmsSimpleLocationDialogController>;

export function renderWmsSimpleLocationDialog(model: Model) {
  const { open, location, onClose, form, size, saving, error, change, chooseSize, submit } = model;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !saving) onClose();
      }}
    >
      <DialogOverlay />
      <DialogContent className="max-w-3xl" dir="rtl">
        <div className="mb-5">
          <DialogTitle className="text-xl font-black">
            {location ? 'ویرایش جای کالا' : 'یک جای جدید بساز'}
          </DialogTitle>
          <DialogDescription className="mt-2">
            فقط بگویید این جای کالا کجاست و چه اندازه‌ای دارد.
          </DialogDescription>
        </div>

        <form onSubmit={submit} className="space-y-5">
          {error && (
            <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
              {error}
            </Alert>
          )}

          <label className="block space-y-1.5 text-sm font-medium">
            <span>این محل برای چیست؟</span>
            <select
              className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              value={form.type}
              onChange={(event) => change('type', event.target.value)}
            >
              {locationTypes.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ['aisleCode', 'راهرو', 'مثلاً A'],
                ['rackCode', 'قفسه', 'مثلاً قفسه ۱'],
                ['tierCode', 'طبقه', 'مثلاً ۲'],
              ] as const
            ).map(([key, label, hint]) => (
              <label key={key} className="space-y-1.5 text-sm font-medium">
                <span>{label}</span>
                <Input value={form[key]} onChange={(event) => change(key, event.target.value)} />
                <span className="block text-xs font-normal text-muted-foreground">{hint}</span>
              </label>
            ))}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold">اندازه این محل</legend>
            <div className="flex flex-wrap gap-2" role="group" aria-label="اندازه این محل">
              {Object.entries(sizes).map(([value, item]) => (
                <Button
                  key={value}
                  type="button"
                  variant={size === value ? 'default' : 'outline'}
                  aria-pressed={size === value}
                  onClick={() => chooseSize(value as keyof typeof sizes)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ['x', 'فاصله از سمت چپ'],
                ['z', 'فاصله از ورودی'],
                ['y', 'ارتفاع از زمین'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="space-y-1.5 text-sm font-medium">
                <span>{label} (متر)</span>
                <Input
                  type="number"
                  step="any"
                  value={form[key]}
                  onChange={(event) => change(key, Number(event.target.value))}
                />
              </label>
            ))}
          </div>

          <label className="block space-y-1.5 text-sm font-medium">
            <span>چند کالا جا می‌شود؟</span>
            <Input
              type="number"
              value={form.maxUnits}
              onChange={(event) => change('maxUnits', Number(event.target.value))}
            />
          </label>

          <Accordion type="single" collapsible className="rounded-lg border px-4">
            <AccordionItem value="advanced" className="border-0">
              <AccordionTrigger className="py-3">تنظیمات پیشرفته</AccordionTrigger>
              <AccordionContent>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ['warehouseCode', 'کد سالن'],
                      ['zoneCode', 'بخش'],
                      ['bayCode', 'ستون'],
                      ['binCode', 'کد دستی'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="space-y-1.5 text-sm font-medium">
                      <span>{label}</span>
                      <Input value={form[key]} onChange={(event) => change(key, event.target.value)} />
                    </label>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {(
                    [
                      ['width', 'عرض دقیق'],
                      ['height', 'ارتفاع دقیق'],
                      ['depth', 'عمق دقیق'],
                      ['rotationY', 'زاویه چرخش'],
                      ['maxWeightKg', 'حداکثر وزن'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="space-y-1.5 text-sm font-medium">
                      <span>{label}</span>
                      <Input
                        type="number"
                        step="any"
                        value={form[key]}
                        onChange={(event) => change(key, Number(event.target.value))}
                      />
                    </label>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              بی‌خیال
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'در حال ذخیره…' : 'ذخیره کن'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
