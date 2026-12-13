'use client';

import { MapPinPlus, Pencil, RefreshCw, SlidersHorizontal, Trash2, Warehouse } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import WmsSimpleLocationDialog, { type EditableLocation } from './wms-simple-location-dialog';
import { locationTypes, numberFormatter } from './wms-location-designer';
import type { useWmsLocationDesignerController } from './wms-location-designer.wms-location-designer-controller';

type Model = ReturnType<typeof useWmsLocationDesignerController>;

export function renderWmsLocationDesigner(model: Model) {
  const {
    warehouseCode,
    setWarehouseCode,
    zoneCode,
    setZoneCode,
    aisleCode,
    setAisleCode,
    rackPrefix,
    setRackPrefix,
    type,
    setType,
    racks,
    setRacks,
    bays,
    setBays,
    tiers,
    setTiers,
    startX,
    setStartX,
    startZ,
    setStartZ,
    rackSpacing,
    setRackSpacing,
    tierSpacing,
    setTierSpacing,
    width,
    setWidth,
    height,
    setHeight,
    depth,
    setDepth,
    capacity,
    setCapacity,
    q,
    setQ,
    data,
    loading,
    saving,
    advanced,
    setAdvanced,
    manualOpen,
    setManualOpen,
    editingLocation,
    setEditingLocation,
    message,
    load,
    afterManualSave,
    submit,
    remove,
  } = model;

  const generatedFields = [
    ['تعداد قفسه', racks, setRacks],
    ['تعداد ستون/Bay', bays, setBays],
    ['تعداد طبقه', tiers, setTiers],
    ['شروع X', startX, setStartX],
    ['شروع Z', startZ, setStartZ],
    ['فاصله قفسه', rackSpacing, setRackSpacing],
    ['فاصله طبقه', tierSpacing, setTierSpacing],
    ['عرض خانه', width, setWidth],
    ['ارتفاع خانه', height, setHeight],
    ['عمق خانه', depth, setDepth],
  ] as const;

  return (
    <Card className="overflow-hidden py-0" dir="rtl">
      <CardHeader className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-black">طراح ساختار سالن، راهرو و قفسه</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            برای شروع فقط نام سالن، راهرو، تعداد قفسه‌ها و طبقه‌ها را وارد کنید.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => {
              setEditingLocation(null);
              setManualOpen(true);
            }}
          >
            <MapPinPlus aria-hidden="true" />
            یک جای جدید
          </Button>
          <Button type="button" variant="outline" onClick={load} disabled={loading}>
            <RefreshCw aria-hidden="true" className={loading ? 'animate-spin' : undefined} />
            بروزرسانی
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        {message && (
          <Alert
            role={message.type === 'error' ? 'alert' : 'status'}
            className={
              message.type === 'error'
                ? 'border-destructive/40 bg-destructive/5 text-destructive'
                : 'border-emerald-600/30 bg-emerald-600/5 text-emerald-800'
            }
          >
            {message.text}
          </Alert>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <label className="col-span-2 space-y-1.5 text-sm font-medium sm:col-span-1">
              <span>نام سالن</span>
              <Input value={warehouseCode} onChange={(event) => setWarehouseCode(event.target.value)} />
            </label>
            <label className="col-span-2 space-y-1.5 text-sm font-medium sm:col-span-1">
              <span>بخش انبار</span>
              <Input value={zoneCode} onChange={(event) => setZoneCode(event.target.value)} />
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              <span>راهرو</span>
              <Input value={aisleCode} onChange={(event) => setAisleCode(event.target.value)} />
            </label>
            {advanced && (
              <label className="space-y-1.5 text-sm font-medium">
                <span>پیشوند قفسه</span>
                <Input value={rackPrefix} onChange={(event) => setRackPrefix(event.target.value)} />
              </label>
            )}
            <label className="space-y-1.5 text-sm font-medium">
              <span>نوع مکان</span>
              <select
                className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                value={type}
                onChange={(event) => setType(event.target.value)}
              >
                {locationTypes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium">
              <span>ظرفیت هر خانه</span>
              <Input
                type="number"
                value={capacity}
                onChange={(event) => setCapacity(Number(event.target.value))}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {generatedFields
              .filter(([label]) => advanced || ['تعداد قفسه', 'تعداد طبقه'].includes(label))
              .map(([label, value, setter]) => (
                <label key={label} className="space-y-1.5 text-sm font-medium">
                  <span>{label}</span>
                  <Input
                    type="number"
                    step="any"
                    value={value}
                    onChange={(event) => setter(Number(event.target.value))}
                  />
                </label>
              ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdvanced((value) => !value)}
            >
              <SlidersHorizontal aria-hidden="true" />
              {advanced ? 'بستن تنظیمات دقیق' : 'تنظیمات دقیق'}
            </Button>
            <Button type="submit" disabled={saving}>
              <Warehouse aria-hidden="true" />
              {saving ? 'در حال ساخت…' : 'ساخت سریع'}
            </Button>
          </div>
        </form>

        <Input
          aria-label="پیدا کردن یک جای انبار"
          placeholder="پیدا کردن یک جای انبار"
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
        {loading && (
          <div className="h-1 w-full overflow-hidden rounded bg-muted" aria-label="در حال بارگذاری">
            <div className="h-full w-1/3 animate-pulse bg-primary" />
          </div>
        )}
      </CardContent>

      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>نام مکان</TableHead>
              <TableHead>جای آن</TableHead>
              <TableHead>نوع</TableHead>
              <TableHead>جای دقیق (متر)</TableHead>
              <TableHead>اندازه</TableHead>
              <TableHead>ظرفیت</TableHead>
              <TableHead>عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.items ?? []).map((item) => (
              <TableRow key={item._id}>
                <TableCell>
                  <div className="font-extrabold">{item.binCode}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{item.warehouseCode}</div>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {item.zoneCode} / {item.aisleCode} / {item.rackCode} / {item.bayCode} / {item.tierCode}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">
                    {locationTypes.find((locationType) => locationType.value === item.type)?.label ??
                      item.type}
                  </Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {numberFormatter.format(item.position.x)}، {numberFormatter.format(item.position.y)}،{' '}
                  {numberFormatter.format(item.position.z)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {item.dimensions.width} × {item.dimensions.height} × {item.dimensions.depth}
                </TableCell>
                <TableCell>{numberFormatter.format(item.capacity?.maxUnits ?? 0)}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingLocation(item as EditableLocation);
                        setManualOpen(true);
                      }}
                    >
                      <Pencil aria-hidden="true" />
                      ویرایش
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-destructive/40 text-destructive hover:bg-destructive/10"
                      onClick={() => void remove(item._id)}
                    >
                      <Trash2 aria-hidden="true" />
                      حذف
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!loading && (data?.items?.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  مکانی برای این فیلتر پیدا نشد.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

      <WmsSimpleLocationDialog
        open={manualOpen}
        location={editingLocation}
        defaultWarehouseCode={warehouseCode}
        onClose={() => setManualOpen(false)}
        onSaved={afterManualSave}
      />
    </Card>
  );
}
