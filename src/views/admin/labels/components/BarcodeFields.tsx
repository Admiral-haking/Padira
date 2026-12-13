'use client';

import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SYMBOLOGY_LABELS, type BarcodeSymbology } from '@/lib/barcode';
import { CODE_SOURCE_LABELS } from '../label-presets';
import { MIN_BARCODE_HEIGHT_MM, maxBarcodeHeightMm } from '../label-constraints';
import type { LabelCodeSource, LabelSettings } from '../labels-types';
import RangeSlider from './RangeSlider';

type Props = {
  settings: LabelSettings;
  updateSettings: (patch: Partial<LabelSettings>) => void;
};

/** Which code is encoded, how, and how tall the bars print. */
export default function BarcodeFields({ settings, updateSettings }: Props) {
  const maxHeight = Math.max(MIN_BARCODE_HEIGHT_MM + 1, maxBarcodeHeightMm(settings.layout));
  const height = Math.min(settings.barcodeHeightMm, maxHeight);
  const codeOptions = Object.entries(CODE_SOURCE_LABELS);
  const symbologyOptions = Object.entries(SYMBOLOGY_LABELS);
  const codeId = 'label-code-source';
  const symbologyId = 'label-barcode-symbology';

  return (
    <div className="space-y-4">
      <div className="grid gap-1.5">
        <Label htmlFor={codeId}>کدی که روی لیبل چاپ می‌شود</Label>
        <Select
          className="w-full"
          value={settings.codeSource}
          onValueChange={(value) => updateSettings({ codeSource: value as LabelCodeSource })}
        >
          <SelectTrigger id={codeId}>
            <SelectValue>
              {CODE_SOURCE_LABELS[settings.codeSource] ?? settings.codeSource}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {codeOptions.map(([value, title]) => (
              <SelectItem key={value} value={value}>{title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={symbologyId}>استاندارد بارکد</Label>
        <Select
          className="w-full"
          value={settings.symbology}
          onValueChange={(value) => updateSettings({ symbology: value as BarcodeSymbology })}
        >
          <SelectTrigger id={symbologyId}>
            <SelectValue>{SYMBOLOGY_LABELS[settings.symbology] ?? settings.symbology}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {symbologyOptions.map(([value, title]) => (
              <SelectItem key={value} value={value}>{title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">
          ارتفاع بارکد: {height.toLocaleString('fa-IR')} میلی‌متر
        </p>
        <RangeSlider
          label="ارتفاع بارکد"
          min={MIN_BARCODE_HEIGHT_MM}
          max={maxHeight}
          step={0.5}
          value={height}
          onChange={(barcodeHeightMm) => updateSettings({ barcodeHeightMm })}
        />
        <p className="text-xs text-muted-foreground">
          بیشینه با توجه به ارتفاع لیبل {maxHeight.toLocaleString('fa-IR')} میلی‌متر است.
        </p>
      </div>
    </div>
  );
}
