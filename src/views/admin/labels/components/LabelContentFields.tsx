'use client';

import { Alert } from '@/components/ui/alert';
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
import { FIELD_LABELS } from '../label-presets';
import type { LabelFieldKey, LabelSettings } from '../labels-types';
import RangeSlider from './RangeSlider';

type Props = {
  settings: LabelSettings;
  updateSettings: (patch: Partial<LabelSettings>) => void;
  toggleField: (key: LabelFieldKey, value: boolean) => void;
};

/** Which blocks a product label prints, plus the store name and price shown. */
export default function LabelContentFields({ settings, updateSettings, toggleField }: Props) {
  const visibleCount = Object.values(settings.fields).filter(Boolean).length;
  const priceModeLabel = settings.priceMode === 'final' ? 'قیمت نهایی (با تخفیف)' : 'قیمت پایه';

  return (
    <div className="space-y-4">
      <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        {(Object.keys(FIELD_LABELS) as LabelFieldKey[]).map((key) => {
          const id = `label-content-${key}`;
          return (
            <label key={key} htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                id={id}
                checked={settings.fields[key]}
                onChange={(event) => toggleField(key, event.target.checked)}
              />
              {FIELD_LABELS[key]}
            </label>
          );
        })}
      </div>
      {visibleCount === 0 ? (
        <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          همهٔ بخش‌ها خاموش‌اند؛ لیبل‌ها خالی چاپ می‌شوند.
        </Alert>
      ) : null}

      <div className="space-y-4 border-t pt-4">
        <div className="grid gap-1.5">
          <Label htmlFor="label-store-name">نام فروشگاه روی لیبل</Label>
          <Input
            id="label-store-name"
            value={settings.storeName}
            onChange={(event) => updateSettings({ storeName: event.target.value })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="label-price-mode">قیمت</Label>
          <Select
            className="w-full"
            value={settings.priceMode}
            onValueChange={(value) =>
              updateSettings({ priceMode: value as LabelSettings['priceMode'] })
            }
          >
            <SelectTrigger id="label-price-mode">
              <SelectValue>{priceModeLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="final">قیمت نهایی (با تخفیف)</SelectItem>
              <SelectItem value="base">قیمت پایه</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            اندازهٔ نوشته‌ها: {Math.round(settings.fontScale * 100).toLocaleString('fa-IR')}٪
          </p>
          <RangeSlider
            label="اندازهٔ نوشته‌ها"
            min={0.7}
            max={1.6}
            step={0.05}
            value={settings.fontScale}
            onChange={(fontScale) => updateSettings({ fontScale })}
          />
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {[
            { key: 'showBorder' as const, label: 'کادر دور لیبل', checked: settings.showBorder },
            { key: 'showCutGuides' as const, label: 'خط برش', checked: settings.showCutGuides },
          ].map(({ key, label: title, checked }) => {
            const id = `label-content-${key}`;
            return (
              <label key={key} htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  id={id}
                  checked={checked}
                  onChange={(event) => {
                    const value = event.target.checked;
                    updateSettings(key === 'showBorder' ? { showBorder: value } : { showCutGuides: value });
                  }}
                />
                {title}
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
