'use client';

import { Network, ListPlus, RefreshCw } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import WmsBarChart from './wms-bar-chart';
import { labels } from './wms-capability-center';
import type { useWmsCapabilityCenterController } from './wms-capability-center.wms-capability-center-controller';

type Model = ReturnType<typeof useWmsCapabilityCenterController>;

export function renderWmsCapabilityCenter(model: Model) {
  const {
    dashboard,
    selectedType,
    setSelectedType,
    note,
    setNote,
    sku,
    setSku,
    barcode,
    setBarcode,
    quantity,
    setQuantity,
    fromBinCode,
    setFromBinCode,
    toBinCode,
    setToBinCode,
    dockCode,
    setDockCode,
    loading,
    saving,
    message,
    types,
    loadDashboard,
    createWorkflow,
  } = model;

  return (
    <Card className="overflow-hidden py-0" dir="rtl">
      <CardHeader className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Network aria-hidden="true" className="size-6 shrink-0 text-primary" />
          <div>
            <h2 className="text-lg font-black">مرکز قابلیت‌های کامل WMS</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              برای هر قابلیت بزرگ، workflow عملیاتی، وضعیت، مسئول و داده اجرایی ثبت می‌شود.
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={loadDashboard} disabled={loading}>
          <RefreshCw aria-hidden="true" className={loading ? 'animate-spin' : undefined} />
          بروزرسانی
        </Button>
      </CardHeader>
      <CardContent className="space-y-5 p-4">
        {loading && (
          <div className="h-1 w-full overflow-hidden rounded bg-muted" aria-label="در حال بارگذاری">
            <div className="h-full w-1/3 animate-pulse bg-primary" />
          </div>
        )}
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

        {dashboard?.capabilities?.some((capability) => capability.open > 0 || capability.completed > 0) && (
          <div className="rounded-lg border p-4">
            <WmsBarChart
              title="عملیات‌های باز به تفکیک قابلیت"
              data={[...(dashboard?.capabilities ?? [])]
                .filter((capability) => capability.open > 0)
                .sort((a, b) => b.open - a.open)
                .slice(0, 8)
                .map((capability) => ({
                  label: labels[capability.type] ?? capability.type,
                  value: capability.open,
                }))}
            />
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(dashboard?.capabilities ?? []).map((capability) => (
            <Card key={capability.type} className="gap-3 p-4 shadow-none">
              <p className="font-extrabold">{labels[capability.type] ?? capability.type}</p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="border-primary/30 text-primary">
                  باز: {capability.open}
                </Badge>
                <Badge className="bg-emerald-700 text-white">
                  کامل: {capability.completed}
                </Badge>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_2fr_auto] md:items-end">
          <label className="space-y-1.5 text-sm font-medium">
            <span>ایجاد عملیات برای قابلیت</span>
            <select
              className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              value={selectedType}
              onChange={(event) => setSelectedType(event.target.value)}
            >
              {types.map((type) => (
                <option key={type} value={type}>
                  {labels[type] ?? type}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>توضیح/هدف عملیات</span>
            <Input value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <Button type="button" onClick={createWorkflow} disabled={saving}>
            <ListPlus aria-hidden="true" />
            {saving ? 'در حال ایجاد…' : 'ایجاد'}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="space-y-1.5 text-sm font-medium">
            <span>SKU</span>
            <Input value={sku} onChange={(event) => setSku(event.target.value)} />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>بارکد</span>
            <Input dir="ltr" value={barcode} onChange={(event) => setBarcode(event.target.value)} />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>تعداد</span>
            <Input
              type="number"
              min={0}
              value={quantity}
              onChange={(event) => setQuantity(Number(event.target.value))}
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>از مکان</span>
            <Input value={fromBinCode} onChange={(event) => setFromBinCode(event.target.value)} />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>به مکان</span>
            <Input value={toBinCode} onChange={(event) => setToBinCode(event.target.value)} />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>Dock/Yard</span>
            <Input value={dockCode} onChange={(event) => setDockCode(event.target.value)} />
          </label>
        </div>
      </CardContent>
    </Card>
  );
}
