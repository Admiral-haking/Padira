'use client';

import { Box, Chip, Container, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import { LocalOfferRounded, LocalShippingRounded, QrCodeScannerRounded } from '@mui/icons-material';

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
import { adminCardSx } from '@/components/admin/admin-tokens';

type Model = ReturnType<typeof useLabelsController>;

const TWO_COLUMN = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', xl: 'minmax(0, 1fr) minmax(0, 1fr)' },
  gap: 2.5,
  alignItems: 'start',
} as const;

function Header({ model }: { model: Model }) {
  const queued = model.totalLabels;
  const queuedOrders = model.orders.totalLabels;

  return (
    <Paper
      elevation={0}
      sx={{
        ...adminCardSx,
        p: { xs: 2, md: 3 },
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="flex-start">
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h4" fontWeight={950}>
            لیبل و بارکد
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 820 }}>
            لیبل کالا، کدهای فروشندگی و بارنامهٔ سفارش‌ها را با اندازهٔ دقیق لیبل‌زن خودتان چاپ
            کنید. تنظیمات روی همین مرورگر ذخیره می‌شود.
          </Typography>
        </Box>
        <Stack spacing={0.5} alignItems="flex-end">
          {queued > 0 && (
            <Chip size="small" color="primary" label={`${queued.toLocaleString('fa-IR')} لیبل`} />
          )}
          {queuedOrders > 0 && (
            <Chip
              size="small"
              color="secondary"
              label={`${queuedOrders.toLocaleString('fa-IR')} بارنامه`}
            />
          )}
        </Stack>
      </Stack>

      <Tabs
        value={model.tab}
        onChange={(_, value) => model.setTab(value)}
        sx={{ mt: 2, minHeight: 0 }}
        variant="scrollable"
        allowScrollButtonsMobile
      >
        <Tab
          value="print"
          icon={<LocalOfferRounded fontSize="small" />}
          iconPosition="start"
          label="لیبل کالا"
          sx={{ minHeight: 44 }}
        />
        <Tab
          value="orders"
          icon={<LocalShippingRounded fontSize="small" />}
          iconPosition="start"
          label="لیبل سفارش"
          sx={{ minHeight: 44 }}
        />
        <Tab
          value="scanner"
          icon={<QrCodeScannerRounded fontSize="small" />}
          iconPosition="start"
          label="لیبل‌خوان"
          sx={{ minHeight: 44 }}
        />
      </Tabs>
    </Paper>
  );
}

function ProductTab({ model }: { model: Model }) {
  return (
    <Stack spacing={2.5} sx={{ minWidth: 0 }}>
      <Box>
        <Typography variant="h6" fontWeight={900}>
          ۱. انتخاب کالا و واریانت
        </Typography>
        <Typography variant="body2" color="text.secondary">
          همهٔ مشخصات هر واریانت را ببینید و موارد لازم را به صف اضافه کنید.
        </Typography>
      </Box>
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
      <Box>
        <Typography variant="h6" fontWeight={900}>
          ۲. بررسی صف چاپ
        </Typography>
        <Typography variant="body2" color="text.secondary">
          تعداد نسخه‌ها و کد انتخابی هر قلم را پیش از چاپ کنترل کنید.
        </Typography>
      </Box>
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
      <Box>
        <Typography variant="h6" fontWeight={900}>
          ۳. طراحی و کنترل خروجی
        </Typography>
        <Typography variant="body2" color="text.secondary">
          تغییرات تنظیمات بلافاصله در پیش‌نمایش اعمال و در همین مرورگر ذخیره می‌شوند.
        </Typography>
      </Box>
      <Box sx={TWO_COLUMN}>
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
      </Box>
    </Stack>
  );
}

function OrdersTab({ model }: { model: Model }) {
  const orders = model.orders;
  return (
    <Box sx={TWO_COLUMN}>
      <Stack spacing={2.5}>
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
      </Stack>
      <Stack spacing={2.5}>
        <OrderLabelPreview
          orders={orders.expanded}
          sender={orders.sender}
          settings={orders.settings}
        />
        <OrderSettingsPanel
          settings={orders.settings}
          applyPreset={orders.applyPreset}
          updateSettings={orders.updateSettings}
          updateLayout={orders.updateLayout}
          setLayoutMode={orders.setLayoutMode}
          toggleField={orders.toggleField}
          resetSettings={orders.resetSettings}
        />
      </Stack>
    </Box>
  );
}

export function renderLabels(model: Model) {
  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 }, minWidth: 0, overflow: 'visible' }}>
      <Stack spacing={2.5}>
        <Header model={model} />

        {model.tab === 'print' && <ProductTab model={model} />}
        {model.tab === 'orders' && <OrdersTab model={model} />}
        {model.tab === 'scanner' && (
          <Box
            sx={{
              ...TWO_COLUMN,
              gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.2fr) minmax(0, 1fr)' },
            }}
          >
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
          </Box>
        )}
      </Stack>
    </Container>
  );
}
