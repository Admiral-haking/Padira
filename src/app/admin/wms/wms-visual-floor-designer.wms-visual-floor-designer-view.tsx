'use client';

import {
  ImagePlus,
  Save,
  Sparkles,
  Trash2,
  Warehouse,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { FLOOR, colors, labels, presets } from './wms-visual-floor-designer';
import type { useWmsVisualFloorDesignerController } from './wms-visual-floor-designer.wms-visual-floor-designer-controller';

type Model = ReturnType<typeof useWmsVisualFloorDesignerController>;

export function renderWmsVisualFloorDesigner(model: Model) {
  const {
    floorRef,
    items,
    warehouseCode,
    setWarehouseCode,
    zoneCode,
    setZoneCode,
    updateSelectedZone,
    planImage,
    planOpacity,
    setPlanOpacity,
    loadPlanImage,
    analyzing,
    analyzeImagesFromFiles,
    selectedId,
    setSelectedId,
    loading,
    saving,
    error,
    selected,
    load,
    create,
    pointerDown,
    pointerMove,
    pointerUp,
    updateSelected,
    saveSelected,
    removeSelected,
  } = model;

  return (
    <Card className="overflow-hidden py-0" dir="rtl">
      <CardHeader className="flex flex-col gap-4 border-b p-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-lg font-black">طراحی گرافیکی انبار</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
            یک جزء بساز، روی پلان بکش و رها کن؛ هر جزء مستقل ذخیره می‌شود. جابه‌جایی روی گرید
            می‌چسبد (با Shift آزاد)، و کلید Delete جزء انتخاب‌شده را حذف می‌کند.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:w-[360px]">
          <label className="space-y-1.5 text-sm font-medium">
            <span>سالن فعال</span>
            <Input value={warehouseCode} onChange={(event) => setWarehouseCode(event.target.value)} />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>بخش جدید</span>
            <Input
              value={zoneCode}
              onChange={(event) => setZoneCode(event.target.value.toUpperCase())}
            />
            <span className="block text-xs font-normal text-muted-foreground">
              اجزای بعدی در این بخش ساخته می‌شوند
            </span>
          </label>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        {error && (
          <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
            {error}
          </Alert>
        )}

        <div className="flex gap-2 overflow-x-auto pb-1">
          {presets.map((preset) => (
            <Button
              key={preset.type}
              type="button"
              variant="outline"
              onClick={() => void create(preset.type, preset.size)}
              disabled={saving}
              className="shrink-0"
            >
              {preset.icon}
              {preset.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline">
            <label>
              <ImagePlus aria-hidden="true" />
              بارگذاری عکس پلان
              <input
                className="sr-only"
                type="file"
                accept="image/*"
                onChange={(event) => loadPlanImage(event.target.files?.[0] ?? null)}
              />
            </label>
          </Button>
          <Button asChild disabled={analyzing}>
            <label>
              <Sparkles aria-hidden="true" />
              {analyzing ? 'در حال تحلیل…' : 'طراحی با هوش مصنوعی از روی عکس‌ها'}
              <input
                className="sr-only"
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => {
                  void analyzeImagesFromFiles(event.target.files);
                  event.target.value = '';
                }}
              />
            </label>
          </Button>
          {planImage && (
            <>
              <Button type="button" variant="outline" onClick={() => loadPlanImage(null)}>
                <Trash2 aria-hidden="true" />
                حذف عکس
              </Button>
              <label className="flex min-w-48 flex-1 items-center gap-3 text-sm text-muted-foreground sm:max-w-xs">
                <span>شفافیت</span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={planOpacity}
                  onChange={(event) => setPlanOpacity(Number(event.target.value))}
                  className="flex-1 accent-primary"
                />
              </label>
            </>
          )}
          <Button type="button" variant="ghost" onClick={load} disabled={loading}>
            {loading ? 'در حال دریافت…' : 'بارگذاری دوباره پلان'}
          </Button>
        </div>

        {loading && (
          <div className="h-1 w-full overflow-hidden rounded bg-muted" aria-label="در حال بارگذاری">
            <div className="h-full w-1/3 animate-pulse bg-primary" />
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(280px,1fr)]">
          <div className="rounded-lg bg-muted/50 p-2 sm:p-4">
            <div
              ref={floorRef}
              onPointerMove={pointerMove}
              onPointerUp={() => void pointerUp()}
              onPointerCancel={() => void pointerUp()}
              className="relative mx-auto w-full max-h-[620px] overflow-hidden border-2 border-border bg-background [touch-action:none] [user-select:none]"
              style={{
                aspectRatio: `${FLOOR.width} / ${FLOOR.depth}`,
                backgroundImage:
                  'linear-gradient(to right, rgba(127,127,127,.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(127,127,127,.16) 1px, transparent 1px)',
                backgroundSize: `${100 / FLOOR.width}% ${100 / FLOOR.depth}%`,
              }}
            >
              {planImage && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 select-none bg-contain bg-center bg-no-repeat"
                  style={{ backgroundImage: `url("${planImage}")`, opacity: planOpacity }}
                />
              )}
              {items.map((item) => (
                <div
                  key={item._id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${labels[item.type] ?? item.type} - ${item.binCode}`}
                  aria-pressed={selectedId === item._id}
                  onPointerDown={(event) => pointerDown(event, item)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedId(item._id);
                    }
                  }}
                  title={`${labels[item.type] ?? item.type} - ${item.binCode}`}
                  className="absolute grid cursor-grab place-items-center overflow-hidden whitespace-nowrap border-2 text-[11px] font-black text-white active:cursor-grabbing"
                  style={{
                    // This view uses Tailwind rather than the RTL MUI style engine,
                    // so left maps directly to the plan's physical X coordinate.
                    left: `${((item.position.x + FLOOR.width / 2) / FLOOR.width) * 100}%`,
                    top: `${((item.position.z + FLOOR.depth / 2) / FLOOR.depth) * 100}%`,
                    width: `${Math.max((item.dimensions.width / FLOOR.width) * 100, 1.4)}%`,
                    height: `${Math.max((item.dimensions.depth / FLOOR.depth) * 100, 1.8)}%`,
                    transform: `translate(-50%, -50%) rotate(${item.rotationY ?? 0}deg)`,
                    backgroundColor: colors[item.type] ?? '#64748b',
                    borderColor: selectedId === item._id ? '#facc15' : 'rgba(255,255,255,.8)',
                    boxShadow:
                      selectedId === item._id ? '0 0 0 3px rgba(250,204,21,.35)' : undefined,
                  }}
                >
                  <span className="text-center leading-tight">
                    {labels[item.type] ?? item.type}
                    <span className="block text-[9px] opacity-85">
                      {item.dimensions.width}×{item.dimensions.depth}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <aside className="rounded-lg border p-4">
            {selected ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-black">جزء انتخاب‌شده</h3>
                  <Badge variant="secondary">{labels[selected.type] ?? selected.type}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">با موس جابه‌جا کن یا عددها را تغییر بده.</p>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>بخش (zone)</span>
                  <Input
                    value={selected.zoneCode}
                    onChange={(event) => updateSelectedZone(event.target.value)}
                  />
                  <span className="block text-xs font-normal text-muted-foreground">
                    تغییر بخشِ این جزء و سپس ذخیره
                  </span>
                </label>
                {(
                  [
                    ['width', 'عرض'],
                    ['depth', 'عمق'],
                    ['height', 'ارتفاع'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="block space-y-1.5 text-sm font-medium">
                    <span>{label} (متر)</span>
                    <Input
                      type="number"
                      step={0.1}
                      min={0.05}
                      value={selected.dimensions[key]}
                      onChange={(event) => updateSelected(key, Number(event.target.value))}
                    />
                  </label>
                ))}
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>ارتفاع از زمین</span>
                  <Input
                    type="number"
                    step={0.1}
                    value={selected.position.y}
                    onChange={(event) => updateSelected('y', Number(event.target.value))}
                  />
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>زاویه</span>
                  <Input
                    type="number"
                    step={5}
                    value={selected.rotationY ?? 0}
                    onChange={(event) => updateSelected('rotationY', Number(event.target.value))}
                  />
                </label>
                <div className="flex gap-2 pt-1">
                  <Button onClick={() => void saveSelected()} disabled={saving} className="flex-1">
                    <Save aria-hidden="true" />
                    {saving ? 'در حال ذخیره…' : 'ذخیره'}
                  </Button>
                  <Button variant="destructive" onClick={() => void removeSelected()}>
                    <Trash2 aria-hidden="true" />
                    حذف
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <Warehouse aria-hidden="true" className="size-12 text-muted-foreground" />
                <h3 className="font-extrabold">یک جزء را انتخاب کن</h3>
                <p className="text-sm text-muted-foreground">
                  سپس می‌توانی اندازه و زاویه‌اش را تغییر بدهی.
                </p>
              </div>
            )}
          </aside>
        </div>
      </CardContent>
    </Card>
  );
}
