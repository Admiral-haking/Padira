'use client';

import { RotateCcw } from 'lucide-react';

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
import BarcodeFields from './BarcodeFields';
import FreeLayoutEditor from './FreeLayoutEditor';
import LabelContentFields from './LabelContentFields';
import LayoutFields from './LayoutFields';
import { THEME_LABELS, type LabelTheme } from '../label-themes';
import { CUSTOM_PRESET_ID, LABEL_PRESETS } from '../label-presets';
import type {
  LabelElementKey,
  LabelElementLayout,
  LabelFieldKey,
  LabelLayout,
  LabelSettings,
} from '../labels-types';

type Props = {
  settings: LabelSettings;
  applyPreset: (presetId: string) => void;
  updateSettings: (patch: Partial<LabelSettings>) => void;
  updateLayout: (patch: Partial<LabelLayout>) => void;
  setLayoutMode: (mode: LabelLayout['mode']) => void;
  toggleField: (key: LabelFieldKey, value: boolean) => void;
  setFreeLayout: (value: boolean) => void;
  updateElementLayout: (key: LabelElementKey, patch: Partial<LabelElementLayout>) => void;
  resetElementLayouts: () => void;
  resetSettings: () => void;
};

function SectionTitle({ children }: { children: string }) {
  return <h3 className="text-xs font-bold tracking-wide text-muted-foreground">{children}</h3>;
}

export default function LabelSettingsPanel({
  settings,
  applyPreset,
  updateSettings,
  updateLayout,
  setLayoutMode,
  toggleField,
  setFreeLayout,
  updateElementLayout,
  resetElementLayouts,
  resetSettings,
}: Props) {
  const selectedPreset = LABEL_PRESETS.find((preset) => preset.id === settings.presetId);
  const selectedPresetLabel = selectedPreset?.title ?? 'سفارشی (ابعاد دستی)';
  const selectedThemeLabel = THEME_LABELS[settings.theme] ?? settings.theme;

  return (
    <Card className="min-w-0 p-4 md:p-6">
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>تنظیمات چاپ</CardTitle>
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
          <SectionTitle>اندازهٔ لیبل و لیبل‌زن</SectionTitle>
          <div className="grid gap-1.5">
            <Label htmlFor="product-label-preset">اندازهٔ آماده</Label>
            <Select className="w-full" value={settings.presetId} onValueChange={applyPreset}>
              <SelectTrigger id="product-label-preset">
                <SelectValue>{selectedPresetLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {LABEL_PRESETS.map((preset) => (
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
          <div className="grid gap-1.5">
            <Label htmlFor="product-label-theme">طرح لیبل</Label>
            <Select
              className="w-full"
              value={settings.theme}
              onValueChange={(theme) => updateSettings({ theme: theme as LabelTheme })}
            >
              <SelectTrigger id="product-label-theme">
                <SelectValue>{selectedThemeLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(THEME_LABELS).map(([value, title]) => (
                  <SelectItem key={value} value={value}>{title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <LayoutFields layout={settings.layout} updateLayout={updateLayout} setMode={setLayoutMode} />
        </section>

        <FreeLayoutEditor
          settings={settings}
          setFreeLayout={setFreeLayout}
          updateElementLayout={updateElementLayout}
          resetElementLayouts={resetElementLayouts}
        />

        <Separator />

        <section className="space-y-3">
          <SectionTitle>بارکد</SectionTitle>
          <BarcodeFields settings={settings} updateSettings={updateSettings} />
        </section>

        <Separator />

        <section className="space-y-3">
          <SectionTitle>محتوای لیبل</SectionTitle>
          <LabelContentFields
            settings={settings}
            updateSettings={updateSettings}
            toggleField={toggleField}
          />
        </section>
      </div>
    </Card>
  );
}
