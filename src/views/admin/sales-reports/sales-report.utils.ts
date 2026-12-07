import type { RangePreset, ReportMode, SalesReportItem } from './sales-report.types';

export const rangeLabels: Record<RangePreset, string> = {
  all: 'همه بازه موجود',
  today: 'امروز',
  '7d': '۷ روز اخیر',
  '30d': '۳۰ روز اخیر',
  '90d': '۹۰ روز اخیر',
  '365d': 'یک سال اخیر',
};

export function formatToman(value: number) {
  return `${Math.round(value || 0).toLocaleString('fa-IR')} تومان`;
}

export function formatNumber(value: number) {
  return (value || 0).toLocaleString('fa-IR');
}

export function formatDate(value?: string) {
  if (!value) return 'بدون داده';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'بدون داده';
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function toCsv(items: SalesReportItem[]) {
  const headers = [
    'کالا',
    'واریانت',
    'SKU',
    'بارکد',
    'تعداد فروش',
    'مبلغ فروش',
    'تعداد سفارش',
    'موجودی',
    'رزرو',
    'پیش‌بینی ۳۰ روزه',
    'نقطه سفارش',
    'پیشنهاد تامین',
    'قیمت فعلی',
    'بهای تمام‌شده',
    'سود ناخالص',
    'درصد سود',
    'آخرین فروش',
    'وضعیت فروش',
    'تفکیک کانال',
  ];
  const rows = items.map((item) => [
    item.title,
    item.variantSummary,
    item.sku,
    item.barcode,
    item.units,
    item.revenue,
    item.orders,
    item.stock,
    item.reserved,
    item.forecast30d,
    item.reorderPoint,
    item.recommendedReorderQuantity,
    item.price,
    item.costPrice,
    item.grossProfit,
    item.grossMarginPercent ?? '',
    item.lastSoldAt ?? '',
    item.salesStatus === 'sold' ? 'فروش داشته' : 'بدون فروش',
    item.platformBreakdown
      .map((row) => `${row.platformLabel}/${row.vendorLabel}: ${row.units} عدد - ${row.revenue}`)
      .join(' | '),
  ]);
  return [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

export function filterSalesReportItems(
  items: SalesReportItem[],
  mode: ReportMode,
  platformFilter: string,
) {
  const platformed =
    platformFilter === 'all'
      ? items
      : items.filter((item) =>
          item.platformBreakdown.some(
            (row) => `${row.platform}:${row.vendorId}` === platformFilter,
          ),
        );
  if (mode === 'sold') return platformed.filter((item) => item.units > 0);
  if (mode === 'no_sale') return platformed.filter((item) => item.units === 0);
  if (mode === 'low') return platformed.filter((item) => item.units > 0 && item.units <= 2);
  if (mode === 'stockout') return platformed.filter((item) => item.units > 0 && item.stock <= 0);
  if (mode === 'reorder')
    return platformed.filter(
      (item) => item.stockPlanStatus === 'critical' || item.stockPlanStatus === 'reorder',
    );
  return platformed;
}
