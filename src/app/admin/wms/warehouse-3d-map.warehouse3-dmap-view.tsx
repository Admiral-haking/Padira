'use client';

import { RefreshCw, Rotate3D } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import WmsBinActions from './wms-bin-actions';
import WmsLabelPrintButton from './wms-label-print';
import { LEGEND, numberFormatter } from './warehouse-3d-map';
import type { useWarehouse3DMapController } from './warehouse-3d-map.warehouse3-dmap-controller';

type Model = ReturnType<typeof useWarehouse3DMapController>;

export function renderWarehouse3DMap(model: Model) {
  const { hostRef, resetViewRef, map, selectedBin, loading, error, loadMap } = model;

  return (
    <Card className="overflow-hidden py-0" dir="rtl">
      <CardHeader className="flex flex-col gap-4 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <Rotate3D aria-hidden="true" className="size-6 shrink-0 text-primary" />
          <div>
            <h2 className="text-lg font-black">نقشه سه‌بعدی انبار</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              راهرو، قفسه، طبقه و محتویات هر مکان از روی مکان‌های تعریف‌شده نمایش داده می‌شود.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => resetViewRef.current?.()}
            disabled={loading || map?.empty}
          >
            <Rotate3D aria-hidden="true" />
            بازنشانی نما
          </Button>
          <Button type="button" variant="outline" onClick={loadMap} disabled={loading}>
            <RefreshCw aria-hidden="true" className={loading ? 'animate-spin' : undefined} />
            بروزرسانی نقشه
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {LEGEND.map((entry) => (
            <div key={entry.label} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-3 rounded-sm"
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-xs text-muted-foreground">{entry.label}</span>
            </div>
          ))}
        </div>
        {loading && (
          <div className="h-1 w-full overflow-hidden rounded bg-muted" aria-label="در حال بارگذاری">
            <div className="h-full w-1/3 animate-pulse bg-primary" />
          </div>
        )}
        {error && (
          <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
            {error}
          </Alert>
        )}
        {map?.empty && !loading && (
          <Alert role="status" className="border-primary/30 bg-primary/5">
            هنوز مکانی برای این انبار تعریف نشده است. از تب «طراحی چیدمان» راهرو و قفسه بسازید تا
            نقشه نمایش داده شود.
          </Alert>
        )}
      </CardContent>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px]">
        <div
          ref={hostRef}
          aria-label="نمای سه‌بعدی قفسه‌ها و مکان‌های انبار"
          className="min-h-[380px] h-[440px] bg-[#07111f] md:h-[680px] [&_canvas]:block [&_canvas]:h-full [&_canvas]:w-full"
        />
        <aside className="border-t p-4 lg:border-s lg:border-t-0">
          {selectedBin ? (
            <div className="space-y-3">
              <p className="text-xs font-medium text-muted-foreground">مکان انتخاب‌شده</p>
              <h3 className="text-2xl font-black" dir="ltr">
                {selectedBin.binCode}
              </h3>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">زون {selectedBin.zoneCode}</Badge>
                <Badge variant="secondary">راهرو {selectedBin.aisleCode}</Badge>
                <Badge variant="secondary">قفسه {selectedBin.rackCode}</Badge>
                <Badge variant="secondary">طبقه {selectedBin.tierCode}</Badge>
              </div>
              <WmsLabelPrintButton
                items={[
                  {
                    code: selectedBin.binCode,
                    title: `${selectedBin.zoneCode}/${selectedBin.aisleCode}`,
                    sub: `قفسه ${selectedBin.rackCode}`,
                  },
                  ...selectedBin.contents
                    .filter((content) => content.barcode)
                    .map((content) => ({
                      code: content.barcode as string,
                      title: content.title,
                      sub: content.sku,
                    })),
                ]}
                label="چاپ برچسب مکان و کالا"
              />
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-3 text-sm">
                <span>موجودی</span>
                <strong>{numberFormatter.format(selectedBin.quantity)}</strong>
                <span>ظرفیت</span>
                <strong>{numberFormatter.format(selectedBin.capacity)}</strong>
                <span>پُری</span>
                <strong>{Math.round(selectedBin.fillRate * 100)}٪</strong>
              </div>
              <h4 className="pt-1 font-extrabold">محتویات داخل مکان</h4>
              {selectedBin.contents.length ? (
                selectedBin.contents.map((item, index) => (
                  <div key={`${item.sku}-${index}`} className="space-y-1 rounded-lg border p-3">
                    <p className="font-bold">
                      {item.title || item.sku || item.barcode || 'کالای بدون نام'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      SKU: {item.sku || '-'} / بارکد: {item.barcode || '-'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Lot: {item.lotNo || '-'} / Serial: {item.serialNo || '-'}
                    </p>
                    <p className="text-xs">
                      وضعیت: {item.status} / تعداد: {numberFormatter.format(item.quantity)} / رزرو:{' '}
                      {numberFormatter.format(item.reservedQuantity)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">برای این مکان موجودی ثبت نشده است.</p>
              )}
              <h4 className="pt-1 font-extrabold">عملیات روی این مکان</h4>
              <WmsBinActions
                binCode={selectedBin.binCode}
                defaultBarcode={selectedBin.contents[0]?.barcode}
                onDone={loadMap}
              />
            </div>
          ) : (
            <p className="text-sm leading-6 text-muted-foreground">
              برای دیدن محتویات، روی یک طبقه یا مکعب موجودی کلیک کنید.
            </p>
          )}
        </aside>
      </div>
    </Card>
  );
}
