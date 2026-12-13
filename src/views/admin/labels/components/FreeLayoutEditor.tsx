'use client';

import { useState } from 'react';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import NumberField from './NumberField';
import RangeSlider from './RangeSlider';
import { DEFAULT_LABEL_ELEMENT_LAYOUTS, LABEL_ELEMENT_LABELS } from '../label-presets';
import type { LabelElementKey, LabelElementLayout, LabelSettings } from '../labels-types';

type Props = {
  settings: LabelSettings;
  setFreeLayout: (value: boolean) => void;
  updateElementLayout: (key: LabelElementKey, patch: Partial<LabelElementLayout>) => void;
  resetElementLayouts: () => void;
};

/** Per-block placement, size and visibility for the free label composition. */
export default function FreeLayoutEditor({
  settings,
  setFreeLayout,
  updateElementLayout,
  resetElementLayouts,
}: Props) {
  const [selected, setSelected] = useState<LabelElementKey>('title');
  const layout = settings.elementLayouts?.[selected] ?? DEFAULT_LABEL_ELEMENT_LAYOUTS[selected];
  const selectedLabel = LABEL_ELEMENT_LABELS[selected];
  const alignLabels: Record<LabelElementLayout['align'], string> = {
    right: 'راست',
    center: 'وسط',
    left: 'چپ',
  };

  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="free-layout" className="rounded-lg border">
        <AccordionTrigger className="px-4 text-start hover:no-underline">
          <span className="space-y-1">
            <span className="block font-bold">ویرایش لایه‌ای اجزای لیبل</span>
            <span className="block text-xs font-normal text-muted-foreground">
              جایگاه، ابعاد و نمایش هر بخش در چاپ و پیش‌نمایش یکسان است.
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-4">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Switch
                id="label-free-layout"
                checked={settings.freeLayout}
                onChange={(event) => setFreeLayout(event.target.checked)}
              />
              <Label htmlFor="label-free-layout">فعال‌سازی جای‌گذاری آزاد اجزا</Label>
            </div>

            <div className="space-y-3 rounded-lg border p-3">
              <Label htmlFor="label-layout-element">بخشی را برای ویرایش انتخاب کنید</Label>
              <Select
                className="w-full"
                value={selected}
                onValueChange={(value) => setSelected(value as LabelElementKey)}
              >
                <SelectTrigger id="label-layout-element">
                  <SelectValue>{selectedLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(LABEL_ELEMENT_LABELS) as LabelElementKey[]).map((key) => (
                    <SelectItem key={key} value={key}>{LABEL_ELEMENT_LABELS[key]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!settings.fields[selected] ? (
                <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                  این بخش در «محتوای لیبل» خاموش است و چاپ نمی‌شود.
                </Alert>
              ) : null}
            </div>

            <div className="space-y-3 rounded-lg border p-3">
              <p className="text-sm font-semibold">کنترل اندازهٔ مستقل همهٔ بخش‌ها</p>
              {(Object.keys(LABEL_ELEMENT_LABELS) as LabelElementKey[]).map((key) => {
                const itemLayout =
                  settings.elementLayouts?.[key] ?? DEFAULT_LABEL_ELEMENT_LAYOUTS[key];
                return (
                  <div key={key} className="space-y-1">
                    <p className="text-xs text-muted-foreground">
                      {LABEL_ELEMENT_LABELS[key]}: {Math.round(itemLayout.fontScale * 100).toLocaleString('fa-IR')}٪
                    </p>
                    <RangeSlider
                      label={LABEL_ELEMENT_LABELS[key]}
                      min={0.5}
                      max={2.5}
                      step={0.05}
                      value={itemLayout.fontScale}
                      onChange={(fontScale) => updateElementLayout(key, { fontScale })}
                    />
                  </div>
                );
              })}
            </div>

            {settings.freeLayout ? (
              <div className="space-y-4 border-t pt-4">
                <label htmlFor="label-layout-visible" className="flex items-center gap-2 text-sm">
                  <Checkbox
                    id="label-layout-visible"
                    checked={layout.visible}
                    onChange={(event) =>
                      updateElementLayout(selected, { visible: event.target.checked })
                    }
                  />
                  نمایش این بخش
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <NumberField
                    label="فاصله از راست"
                    value={layout.x}
                    onChange={(x) => updateElementLayout(selected, { x })}
                    max={99}
                    adornment="٪"
                  />
                  <NumberField
                    label="فاصله از بالا"
                    value={layout.y}
                    onChange={(y) => updateElementLayout(selected, { y })}
                    max={99}
                    adornment="٪"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <NumberField
                    label="عرض بخش"
                    value={layout.width}
                    onChange={(width) => updateElementLayout(selected, { width })}
                    min={1}
                    max={100}
                    adornment="٪"
                  />
                  <NumberField
                    label="ارتفاع بخش"
                    value={layout.height}
                    onChange={(height) => updateElementLayout(selected, { height })}
                    min={1}
                    max={100}
                    adornment="٪"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
                  <div className="grid gap-1.5">
                    <Label htmlFor="label-layout-align">چیدمان متن</Label>
                    <Select
                      className="w-full"
                      value={layout.align}
                      onValueChange={(align) =>
                        updateElementLayout(selected, {
                          align: align as LabelElementLayout['align'],
                        })
                      }
                    >
                      <SelectTrigger id="label-layout-align">
                        <SelectValue>{alignLabels[layout.align]}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="right">راست</SelectItem>
                        <SelectItem value="center">وسط</SelectItem>
                        <SelectItem value="left">چپ</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <NumberField
                    label="لایه"
                    value={layout.zIndex}
                    onChange={(zIndex) => updateElementLayout(selected, { zIndex })}
                    max={20}
                    adornment="ترتیب"
                  />
                </div>
                <Button size="sm" variant="outline" onClick={resetElementLayouts}>
                  بازنشانی چیدمان همهٔ اجزا
                </Button>
              </div>
            ) : null}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
