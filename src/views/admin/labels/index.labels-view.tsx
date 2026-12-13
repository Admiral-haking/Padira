'use client';

import { PackageOpen, QrCode, Truck } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import LabelPreview from './components/LabelPreview';
import LabelQueuePanel from './components/LabelQueuePanel';
import LabelSearchPanel from './components/LabelSearchPanel';
import LabelSettingsPanel from './components/LabelSettingsPanel';
import OrderLabelPreview from './components/OrderLabelPreview';
import OrderQueuePanel from './components/OrderQueuePanel';
import OrderSearchPanel from './components/OrderSearchPanel';
import OrderSettingsPanel from './components/OrderSettingsPanel';
import ScannerStation from './components/ScannerStation';
import type { useLabelsController } from './index.labels-controller';

type Model = ReturnType<typeof useLabelsController>;

const TWO_COLUMN = 'grid min-w-0 items-start gap-5 xl:grid-cols-2';

function Header({ model }: { model: Model }) {
  const queued = model.totalLabels;
  const queuedOrders = model.orders.totalLabels;

  return (
    <Card>
      <CardContent className="space-y-5 p-5 md:p-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <CardTitle className="text-2xl">لیبل و بارکد</CardTitle>
            <CardDescription className="mt-2 max-w-4xl leading-6">
              لیبل کالا، کدهای فروشندگی و بارنامهٔ سفارش‌ها را با اندازهٔ دقیق لیبل‌زن خودتان چاپ
              کنید. تنظیمات روی همین مرورگر ذخیره می‌شود.
            </CardDescription>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {queued > 0 ? (
              <Badge>{queued.toLocaleString('fa-IR')} لیبل</Badge>
            ) : null}
            {queuedOrders > 0 ? (
              <Badge variant="secondary">
                {queuedOrders.toLocaleString('fa-IR')} بارنامه
              </Badge>
            ) : null}
          </div>
        </div>

        <Tabs value={model.tab} onValueChange={(value) => model.setTab(value as Model['tab'])}>
          <div className="overflow-x-auto">
            <TabsList className="h-auto min-w-max">
              <TabsTrigger value="print" className="gap-2">
                <PackageOpen className="size-4" />
                لیبل کالا
              </TabsTrigger>
              <TabsTrigger value="orders" className="gap-2">
                <Truck className="size-4" />
                لیبل سفارش
              </TabsTrigger>
              <TabsTrigger value="scanner" className="gap-2">
                <QrCode className="size-4" />
                لیبل‌خوان
              </TabsTrigger>
            </TabsList>
          </div>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function ProductTab({ model }: { model: Model }) {
  return (
    <div className="min-w-0 space-y-5">
      <SectionHeading
        title="۱. انتخاب کالا و واریانت"
        description="همهٔ مشخصات هر واریانت را ببینید و موارد لازم را به صف اضافه کنید."
      />
      <LabelSearchPanel
        query={model.query}
        setQuery={model.setQuery}
        onlyWithBarcode={model.onlyWithBarcode}
        setOnlyWithBarcode={model.setOnlyWithBarcode}
        results={model.results}
        total={model.total}
        variantTotal={model.variantTotal}
        page={model.page}
        setPage={model.setPage}
        pageSize={model.pageSize}
        isLoading={model.isLoading}
        isValidating={model.isValidating}
        error={model.error}
        refresh={model.refresh}
        queuedIds={model.queuedIds}
        addToQueue={model.addToQueue}
        addManyToQueue={model.addManyToQueue}
      />
      <SectionHeading
        title="۲. بررسی صف چاپ"
        description="تعداد نسخه‌ها و کد انتخابی هر قلم را پیش از چاپ کنترل کنید."
      />
      <LabelQueuePanel
        queue={model.queue}
        settings={model.settings}
        totalLabels={model.totalLabels}
        issues={model.issues}
        printing={model.printing}
        setCopies={model.setCopies}
        removeFromQueue={model.removeFromQueue}
        clearQueue={model.clearQueue}
        print={model.print}
        downloadHtml={model.downloadHtml}
      />
      <SectionHeading
        title="۳. طراحی و کنترل خروجی"
        description="تغییرات تنظیمات بلافاصله در پیش‌نمایش اعمال و در همین مرورگر ذخیره می‌شوند."
      />
      <div className={TWO_COLUMN}>
        <LabelPreview
          items={model.expanded}
          settings={model.settings}
          updateElementLayout={model.updateElementLayout}
        />
        <LabelSettingsPanel
          settings={model.settings}
          applyPreset={model.applyPreset}
          updateSettings={model.updateSettings}
          updateLayout={model.updateLayout}
          setLayoutMode={model.setLayoutMode}
          toggleField={model.toggleField}
          setFreeLayout={model.setFreeLayout}
          updateElementLayout={model.updateElementLayout}
          resetElementLayouts={model.resetElementLayouts}
          resetSettings={model.resetSettings}
        />
      </div>
    </div>
  );
}

function OrdersTab({ model }: { model: Model }) {
  const orders = model.orders;
  return (
    <div className={TWO_COLUMN}>
      <div className="space-y-5">
        <OrderSearchPanel
          query={orders.query}
          setQuery={orders.setQuery}
          pendingOnly={orders.pendingOnly}
          setPendingOnly={orders.setPendingOnly}
          results={orders.results}
          total={orders.total}
          isLoading={orders.isLoading}
          isValidating={orders.isValidating}
          error={orders.error}
          refresh={orders.refresh}
          queuedIds={orders.queuedIds}
          addToQueue={orders.addToQueue}
          addAll={orders.addAll}
        />
        <OrderQueuePanel
          queue={orders.queue}
          totalLabels={orders.totalLabels}
          issues={orders.issues}
          printing={orders.printing}
          setCopies={orders.setCopies}
          removeFromQueue={orders.removeFromQueue}
          clearQueue={orders.clearQueue}
          print={orders.print}
          downloadHtml={orders.downloadHtml}
        />
      </div>
      <div className="space-y-5">
        <OrderLabelPreview orders={orders.expanded} sender={orders.sender} settings={orders.settings} />
        <OrderSettingsPanel
          settings={orders.settings}
          applyPreset={orders.applyPreset}
          updateSettings={orders.updateSettings}
          updateLayout={orders.updateLayout}
          setLayoutMode={orders.setLayoutMode}
          toggleField={orders.toggleField}
          resetSettings={orders.resetSettings}
        />
      </div>
    </div>
  );
}

export function renderLabels(model: Model) {
  return (
    <div className="mx-auto w-full max-w-[1600px] min-w-0 space-y-5 overflow-visible px-4 py-6 lg:py-10">
      <Header model={model} />
      {model.tab === 'print' ? <ProductTab model={model} /> : null}
      {model.tab === 'orders' ? <OrdersTab model={model} /> : null}
      {model.tab === 'scanner' ? (
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
          <ScannerStation lookupCode={model.lookupCode} addToQueue={model.addToQueue} />
          <LabelQueuePanel
            queue={model.queue}
            settings={model.settings}
            totalLabels={model.totalLabels}
            issues={model.issues}
            printing={model.printing}
            setCopies={model.setCopies}
            removeFromQueue={model.removeFromQueue}
            clearQueue={model.clearQueue}
            print={model.print}
            downloadHtml={model.downloadHtml}
          />
        </div>
      ) : null}
    </div>
  );
}
