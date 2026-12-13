import { Badge } from '@/components/ui/badge';
import AdminDataList, { type DataColumn } from '@/components/admin/data-list';
import type { SalesReportItem } from '../sales-report.types';
import { formatDate, formatNumber, formatToman } from '../sales-report.utils';
import { PlatformBreakdownChips, ProductMini } from './SalesReportPrimitives';

const stockPlanLabel = {
  critical: 'بحرانی',
  reorder: 'سفارش بده',
  watch: 'زیر نظر',
  ok: 'کافی',
} as const;

const marginLabel = {
  missing_cost: 'بدون بها',
  loss: 'زیان',
  low_margin: 'کم‌سود',
  healthy: 'سالم',
} as const;

function SalesReportColumns(): DataColumn<SalesReportItem>[] {
  return [
    {
      key: 'product',
      header: 'کالا',
      role: 'title',
      width: 280,
      render: (item) => <ProductMini item={item} />,
    },
    {
      key: 'variant',
      header: 'مشخصات واریانت',
      render: (item) => (
        <>
          <p className="text-sm font-bold">{item.variantSummary || 'واریانت اصلی'}</p>
          <p className="text-xs text-muted-foreground">
            SKU: {item.sku || '-'} | بارکد: {item.barcode || '-'} | برند: {item.brand || '-'}
          </p>
        </>
      ),
    },
    {
      key: 'units',
      header: 'تعداد',
      align: 'end',
      render: (item) => `${formatNumber(item.units)} ${item.trackingUnit}`,
    },
    {
      key: 'revenue',
      header: 'مبلغ فروش',
      align: 'end',
      render: (item) => <span className="text-sm font-black">{formatToman(item.revenue)}</span>,
    },
    { key: 'orders', header: 'سفارش', align: 'end', render: (item) => formatNumber(item.orders) },
    {
      key: 'platforms',
      header: 'پلتفرم‌ها',
      render: (item) => <PlatformBreakdownChips item={item} />,
    },
    {
      key: 'stock',
      header: 'موجودی',
      align: 'end',
      render: (item) => (
        <div>
          <p className="text-sm">{formatNumber(item.stock)}</p>
          <p className="text-xs text-muted-foreground">رزرو: {formatNumber(item.reserved)}</p>
        </div>
      ),
    },
    {
      key: 'reorder',
      header: 'تامین',
      align: 'end',
      render: (item) => (
        <div className="flex flex-col items-end gap-1">
          <Badge
            variant={item.stockPlanStatus === 'critical' ? 'destructive' : 'outline'}
            className={
              item.stockPlanStatus === 'reorder'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                : item.stockPlanStatus === 'watch'
                  ? 'border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-200'
                  : item.stockPlanStatus === 'ok'
                    ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : ''
            }
          >
            {stockPlanLabel[item.stockPlanStatus]}
          </Badge>
          <p className="text-xs text-muted-foreground">
            پوشش:{' '}
            {item.daysOfCover === null ? 'بدون فروش' : `${formatNumber(item.daysOfCover)} روز`}
          </p>
          <p className="text-xs text-muted-foreground">
            پیشنهاد: {formatNumber(item.recommendedReorderQuantity)}
          </p>
        </div>
      ),
    },
    {
      key: 'profit',
      header: 'سود',
      align: 'end',
      render: (item) => (
        <div className="flex flex-col items-end gap-1">
          <Badge
            variant={item.marginStatus === 'loss' ? 'destructive' : 'outline'}
            className={
              item.marginStatus === 'low_margin'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                : item.marginStatus === 'healthy'
                  ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : ''
            }
          >
            {marginLabel[item.marginStatus]}
          </Badge>
          <p className="text-xs text-muted-foreground">سود: {formatToman(item.grossProfit)}</p>
          <p className="text-xs text-muted-foreground">بها: {formatToman(item.costPrice)}</p>
        </div>
      ),
    },
    {
      key: 'lastSold',
      header: 'آخرین فروش',
      role: 'meta',
      render: (item) => formatDate(item.lastSoldAt),
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (item) => (
        <Badge
          variant={item.units > 0 ? 'outline' : 'secondary'}
          className={
            item.units > 0
              ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
          }
        >
          {item.units > 0 ? 'فروش داشته' : 'بدون فروش'}
        </Badge>
      ),
    },
  ];
}

export default function SalesReportTable({ items }: { items: SalesReportItem[] }) {
  return (
    <AdminDataList
      columns={SalesReportColumns()}
      rows={items}
      getRowKey={(item) => item.variantId}
      minWidth={1500}
      caption="گزارش فروش محصولات"
      emptyState={
        <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
          <p className="text-sm font-black">ردیفی برای فیلتر انتخاب‌شده پیدا نشد.</p>
          <p className="text-sm text-muted-foreground">بازه زمانی یا فیلتر پلتفرم را تغییر دهید.</p>
        </div>
      }
    />
  );
}
