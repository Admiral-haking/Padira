'use client';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MIN_BARCODE_HEIGHT_MM, maxBarcodeHeightMm } from '../label-constraints';
import type { OrderLabelSettings } from '../labels-types';
import RangeSlider from './RangeSlider';

type Props = {
  settings: OrderLabelSettings;
  updateSettings: (patch: Partial<OrderLabelSettings>) => void;
};

const ACCENTS = [
  { value: '#C2410C', label: 'نارنجی سوخته (پیش‌فرض)' },
  { value: '#111827', label: 'مشکی' },
  { value: '#0F766E', label: 'سبز دریایی' },
  { value: '#1D4ED8', label: 'آبی' },
  { value: '#9D174D', label: 'زرشکی' },
];

/** Colour, density and the footer note of the parcel label. */
export default function OrderAppearanceFields({ settings, updateSettings }: Props) {
  const maxBarcodeHeight = Math.max(MIN_BARCODE_HEIGHT_MM + 1, maxBarcodeHeightMm(settings.layout));
  const barcodeHeight = Math.min(settings.barcodeHeightMm, maxBarcodeHeight);
  const accent = ACCENTS.find((option) => option.value === settings.accentColor);

  return (
    <div className="mt-3 space-y-4">
      <div className="grid gap-1.5">
        <Label htmlFor="order-label-accent">رنگ تأکید</Label>
        <Select
          className="w-full"
          value={settings.accentColor}
          onValueChange={(accentColor) => updateSettings({ accentColor })}
        >
          <SelectTrigger id="order-label-accent">
            <SelectValue>{accent?.label ?? settings.accentColor}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {ACCENTS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-3.5 rounded-full border"
                    style={{ backgroundColor: option.value }}
                  />
                  {option.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">
          حداکثر اقلام روی بارنامه: {settings.maxItems.toLocaleString('fa-IR')}
        </p>
        <RangeSlider
          label="حداکثر اقلام روی بارنامه"
          min={1}
          max={25}
          step={1}
          value={settings.maxItems}
          onChange={(maxItems) => updateSettings({ maxItems })}
        />
      </div>

      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">
          اندازهٔ نوشته‌ها: {Math.round(settings.fontScale * 100).toLocaleString('fa-IR')}٪
        </p>
        <RangeSlider
          label="اندازهٔ نوشته‌های بارنامه"
          min={0.7}
          max={1.5}
          step={0.05}
          value={settings.fontScale}
          onChange={(fontScale) => updateSettings({ fontScale })}
        />
      </div>

      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">
          ارتفاع بارکد: {barcodeHeight.toLocaleString('fa-IR')} میلی‌متر
        </p>
        <RangeSlider
          label="ارتفاع بارکد بارنامه"
          min={MIN_BARCODE_HEIGHT_MM}
          max={maxBarcodeHeight}
          step={0.5}
          value={barcodeHeight}
          onChange={(barcodeHeightMm) => updateSettings({ barcodeHeightMm })}
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="order-label-footer">یادداشت پایین بارنامه</Label>
        <Input
          id="order-label-footer"
          value={settings.footerNote}
          onChange={(event) => updateSettings({ footerNote: event.target.value })}
          placeholder="مثلاً شرایط مرجوعی یا تشکر"
        />
      </div>

      <label htmlFor="order-label-border" className="flex cursor-pointer items-center gap-2 text-sm">
        <Checkbox
          id="order-label-border"
          checked={settings.showBorder}
          onChange={(event) => updateSettings({ showBorder: event.target.checked })}
        />
        کادر دور بارنامه
      </label>
    </div>
  );
}
