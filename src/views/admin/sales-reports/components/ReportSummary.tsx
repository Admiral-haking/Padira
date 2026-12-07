import { Box, Typography } from '@mui/material';
import type { SalesReportResponse } from '../sales-report.types';
import { formatDate, formatNumber, formatToman } from '../sales-report.utils';
import { FeaturedProductCard, MetricCard } from './SalesReportPrimitives';
import PlatformSummaryGrid from './PlatformSummaryGrid';

export default function ReportSummary({ data }: { data: SalesReportResponse }) {
  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 1.5,
        }}
      >
        <MetricCard
          label="فروش کل"
          value={formatToman(data.summary.totalRevenue)}
          hint={`${formatNumber(data.summary.totalOrders)} سفارش`}
        />
        <MetricCard
          label="تعداد فروش"
          value={formatNumber(data.summary.totalUnits)}
          hint="جمع همه پلتفرم‌ها"
        />
        <MetricCard
          label="واریانت فروش‌دار"
          value={formatNumber(data.summary.soldVariants)}
          hint={`میانگین: ${formatToman(data.summary.averageRevenuePerSoldVariant)}`}
        />
        <MetricCard
          label="بدون فروش"
          value={formatNumber(data.summary.noSaleVariants)}
          hint={`${formatNumber(data.summary.lowSaleVariants)} کم‌فروش`}
        />
        <MetricCard
          label="نیازمند تامین"
          value={formatNumber(data.summary.reorderVariants)}
          hint={`${formatNumber(data.summary.criticalReorderVariants)} بحرانی | پیشنهاد تامین ${formatNumber(data.summary.totalRecommendedReorderQuantity)}`}
        />
        <MetricCard
          label="سود ناخالص"
          value={formatToman(data.summary.totalGrossProfit)}
          hint={`${formatNumber(data.summary.lowMarginVariants)} کم‌سود/زیان | ${formatNumber(data.summary.missingCostVariants)} بدون بهای تمام‌شده`}
        />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5 }}>
        <FeaturedProductCard
          title="پرفروش‌ترین از نظر تعداد"
          item={data.summary.bestSeller}
          value={
            data.summary.bestSeller
              ? `${formatNumber(data.summary.bestSeller.units)} فروش`
              : undefined
          }
        />
        <FeaturedProductCard
          title="بیشترین مبلغ فروش"
          item={data.summary.highestRevenue}
          value={
            data.summary.highestRevenue
              ? formatToman(data.summary.highestRevenue.revenue)
              : undefined
          }
        />
      </Box>

      <PlatformSummaryGrid rows={data.platformSummary} />

      <Typography variant="caption" color="text.secondary">
        بازه داده دیتابیس: {formatDate(data.range.databaseFirstSaleAt)} تا{' '}
        {formatDate(data.range.databaseLastSaleAt)}
      </Typography>
    </>
  );
}
