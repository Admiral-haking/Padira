'use client';

import { RotateCcw } from 'lucide-react';

import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import LayoutFields from './LayoutFields';
import OrderAppearanceFields from './OrderAppearanceFields';
import { CUSTOM_PRESET_ID, ORDER_FIELD_LABELS, ORDER_LABEL_PRESETS } from '../label-presets';
import type { LabelLayout, OrderLabelFieldKey, OrderLabelSettings } from '../labels-types';

type Props = {
  settings: OrderLabelSettings;
  applyPreset: (presetId: string) => void;
  updateSettings: (patch: Partial<OrderLabelSettings>) => void;
  updateLayout: (patch: Partial<LabelLayout>) => void;
  setLayoutMode: (mode: LabelLayout['mode']) => void;
  toggleField: (key: OrderLabelFieldKey, value: boolean) => void;
  resetSettings: () => void;
};

function SectionTitle({ children }: { children: string }) {
  return <h3 className="text-xs font-bold tracking-wide text-muted-foreground">{children}</h3>;
}

export default function OrderSettingsPanel({
  settings,
  applyPreset,
  updateSettings,
  updateLayout,
  setLayoutMode,
  toggleField,
  resetSettings,
}: Props) {
  const visibleFields = Object.values(settings.fields).filter(Boolean).length;
  const selectedPreset = ORDER_LABEL_PRESETS.find((preset) => preset.id === settings.presetId);
  const selectedPresetLabel = selectedPreset?.title ?? 'سفارشی (ابعاد دستی)';

  return (
    <Card className="min-w-0 p-4 md:p-6">
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>تنظیمات بارنامه</CardTitle>
            <CardDescription className="text-emerald-700 dark:text-emerald-400">
              ذخیرهٔ خودکار فعال است
            </CardDescription>
          </div>
          <Button size="sm" variant="ghost" onClick={resetSettings}>
            <RotateCcw className="size-4" />
            بازنشانی همه
          </Button>
        </div>

        <Separator />

        <section className="space-y-3">
          <SectionTitle>اندازهٔ بارنامه</SectionTitle>
          <div className="grid gap-1.5">
            <Label htmlFor="order-label-preset">اندازهٔ آماده</Label>
            <Select className="w-full" value={settings.presetId} onValueChange={applyPreset}>
              <SelectTrigger id="order-label-preset">
                <SelectValue>{selectedPresetLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {ORDER_LABEL_PRESETS.map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    <span className="flex flex-col items-start gap-1">
                      <span>{preset.title}</span>
                      <span className="text-xs text-muted-foreground">{preset.hint}</span>
                    </span>
                  </SelectItem>
                ))}
                <SelectItem value={CUSTOM_PRESET_ID}>سفارشی (ابعاد دستی)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <LayoutFields
            layout={settings.layout}
            updateLayout={updateLayout}
            setMode={setLayoutMode}
            showPageSize
            minWidthMm={50}
            minHeightMm={50}
          />
        </section>

        <Separator />

        <section className="space-y-3">
          <SectionTitle>بخش‌های بارنامه</SectionTitle>
          <p className="text-xs text-muted-foreground">
            {visibleFields.toLocaleString('fa-IR')} بخش از{' '}
            {Object.keys(ORDER_FIELD_LABELS).length.toLocaleString('fa-IR')} بخش چاپ می‌شود.
          </p>
          <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
            {(Object.keys(ORDER_FIELD_LABELS) as OrderLabelFieldKey[]).map((key) => {
              const id = `order-label-field-${key}`;
              return (
                <label key={key} htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    id={id}
                    checked={settings.fields[key]}
                    onChange={(event) => toggleField(key, event.target.checked)}
                  />
                  {ORDER_FIELD_LABELS[key]}
                </label>
              );
            })}
          </div>
        </section>

        <Separator />

        <section className="space-y-3">
          <SectionTitle>ظاهر</SectionTitle>
          <OrderAppearanceFields settings={settings} updateSettings={updateSettings} />
        </section>
      </div>
    </Card>
  );
}
