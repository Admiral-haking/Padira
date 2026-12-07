import { Chip, Stack, Typography } from '@mui/material';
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
          <Typography variant="body2" fontWeight={800}>
            {item.variantSummary || 'واریانت اصلی'}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div">
            SKU: {item.sku || '-'} | بارکد: {item.barcode || '-'} | برند: {item.brand || '-'}
          </Typography>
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
      render: (item) => (
        <Typography variant="body2" fontWeight={900}>
          {formatToman(item.revenue)}
        </Typography>
      ),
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
        <>
          <Typography variant="body2">{formatNumber(item.stock)}</Typography>
          <Typography variant="caption" color="text.secondary">
            رزرو: {formatNumber(item.reserved)}
          </Typography>
        </>
      ),
    },
    {
      key: 'reorder',
      header: 'تامین',
      align: 'end',
      render: (item) => (
        <Stack spacing={0.4} alignItems="flex-end">
          <Chip
            size="small"
            color={
              item.stockPlanStatus === 'critical'
                ? 'error'
                : item.stockPlanStatus === 'reorder'
                  ? 'warning'
                  : item.stockPlanStatus === 'watch'
                    ? 'info'
                    : 'success'
            }
            variant={item.stockPlanStatus === 'ok' ? 'outlined' : 'filled'}
            label={stockPlanLabel[item.stockPlanStatus]}
          />
          <Typography variant="caption" color="text.secondary">
            پوشش:{' '}
            {item.daysOfCover === null ? 'بدون فروش' : `${formatNumber(item.daysOfCover)} روز`}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            پیشنهاد: {formatNumber(item.recommendedReorderQuantity)}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'profit',
      header: 'سود',
      align: 'end',
      render: (item) => (
        <Stack spacing={0.4} alignItems="flex-end">
          <Chip
            size="small"
            color={
              item.marginStatus === 'loss'
                ? 'error'
                : item.marginStatus === 'low_margin'
                  ? 'warning'
                  : item.marginStatus === 'missing_cost'
                    ? 'default'
                    : 'success'
            }
            variant={item.marginStatus === 'healthy' ? 'outlined' : 'filled'}
            label={marginLabel[item.marginStatus]}
          />
          <Typography variant="caption" color="text.secondary">
            سود: {formatToman(item.grossProfit)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            بها: {formatToman(item.costPrice)}
          </Typography>
        </Stack>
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
        <Chip
          size="small"
          color={item.units > 0 ? 'success' : 'warning'}
          variant={item.units > 0 ? 'filled' : 'outlined'}
          label={item.units > 0 ? 'فروش داشته' : 'بدون فروش'}
        />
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
        <Stack alignItems="center" spacing={1} sx={{ py: 6 }}>
          <Typography variant="subtitle2" fontWeight={900}>
            ردیفی برای فیلتر انتخاب‌شده پیدا نشد.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            بازه زمانی یا فیلتر پلتفرم را تغییر دهید.
          </Typography>
        </Stack>
      }
    />
  );
}
