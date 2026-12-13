'use client';

import { Button } from '@/components/ui/button';
import NumberField from './NumberField';
import type { LabelLayout } from '../labels-types';

type Props = {
  layout: LabelLayout;
  updateLayout: (patch: Partial<LabelLayout>) => void;
  setMode: (mode: LabelLayout['mode']) => void;
  /**
   * Parcel labels are pinned to a paper size (A4/A5); product sticker sheets
   * tile the page and let the browser pick it.
   */
  showPageSize?: boolean;
  minWidthMm?: number;
  minHeightMm?: number;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

/**
 * The single place label geometry is edited — stock (roll/sheet), label size,
 * tiling and sheet margins — so both label editors offer the same controls.
 */
export default function LayoutFields({
  layout,
  updateLayout,
  setMode,
  showPageSize = false,
  minWidthMm = 10,
  minHeightMm = 10,
}: Props) {
  const capacity =
    layout.mode === 'sheet' && layout.rows > 1 ? layout.columns * layout.rows : layout.columns;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 rounded-lg bg-muted p-1" role="group" aria-label="حالت چاپ">
        <Button
          size="sm"
          variant={layout.mode === 'roll' ? 'default' : 'ghost'}
          aria-pressed={layout.mode === 'roll'}
          onClick={() => setMode('roll')}
        >
          رول (هر لیبل یک صفحه)
        </Button>
        <Button
          size="sm"
          variant={layout.mode === 'sheet' ? 'default' : 'ghost'}
          aria-pressed={layout.mode === 'sheet'}
          onClick={() => setMode('sheet')}
        >
          برگه (چند لیبل در صفحه)
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label="عرض لیبل"
          value={layout.widthMm}
          onChange={(widthMm) => updateLayout({ widthMm })}
          min={minWidthMm}
        />
        <NumberField
          label="ارتفاع لیبل"
          value={layout.heightMm}
          onChange={(heightMm) => updateLayout({ heightMm })}
          min={minHeightMm}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <NumberField
          label="تعداد در عرض"
          value={layout.columns}
          onChange={(columns) => updateLayout({ columns })}
          min={1}
          max={12}
          adornment="ستون"
        />
        <NumberField
          label="فاصلهٔ افقی"
          value={layout.gapXMm}
          onChange={(gapXMm) => updateLayout({ gapXMm })}
          max={50}
          step={0.5}
        />
        <NumberField
          label="فاصلهٔ عمودی"
          value={layout.gapYMm}
          onChange={(gapYMm) => updateLayout({ gapYMm })}
          max={50}
          step={0.5}
        />
      </div>

      {layout.mode === 'sheet' ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="حاشیهٔ افقی برگه"
              value={layout.marginXMm}
              onChange={(marginXMm) => updateLayout({ marginXMm })}
              max={60}
              step={0.5}
            />
            <NumberField
              label="حاشیهٔ عمودی برگه"
              value={layout.marginYMm}
              onChange={(marginYMm) => updateLayout({ marginYMm })}
              max={60}
              step={0.5}
            />
          </div>
          {showPageSize ? (
            <div className="grid grid-cols-2 gap-3">
              <NumberField
                label="عرض برگه"
                value={layout.pageWidthMm ?? 210}
                onChange={(pageWidthMm) => updateLayout({ pageWidthMm })}
                min={50}
                max={500}
              />
              <NumberField
                label="ارتفاع برگه"
                value={layout.pageHeightMm ?? 297}
                onChange={(pageHeightMm) => updateLayout({ pageHeightMm })}
                min={50}
                max={500}
              />
            </div>
          ) : null}
        </>
      ) : null}

      <div className="space-y-1 text-xs leading-5 text-muted-foreground">
        <p>
          {layout.mode === 'roll'
            ? 'حالت رول: هر لیبل یک صفحهٔ جدا با همین ابعاد است — همان چیزی که لیبل‌زن حرارتی می‌خواهد.'
            : 'حالت برگه: لیبل‌ها با فاصله‌های بالا روی برگه چیده می‌شوند.'}
        </p>
        <p>
          {layout.columns > 1 ? `${fa(layout.columns)} لیبل در عرض · ` : ''}
          {layout.mode === 'sheet' && layout.rows > 1
            ? `ظرفیت هر برگه ${fa(capacity)} لیبل است.`
            : 'هر ردیف چاپ، یک صفحه است.'}
        </p>
      </div>
    </div>
  );
}
