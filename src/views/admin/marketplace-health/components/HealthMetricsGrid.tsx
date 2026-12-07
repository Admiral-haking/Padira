import { Grid } from '@mui/material';

import type { MarketplaceHealthItem } from '@/services/marketplace/health';
import MetricPill from './MetricPill';

export default function HealthMetricsGrid({ item }: { item: MarketplaceHealthItem }) {
  return (
    <Grid container spacing={1}>
      <Grid size={{ xs: 6 }}>
        <MetricPill label="تنوع‌ها" value={item.metrics.totalVariants} />
      </Grid>
      <Grid size={{ xs: 6 }}>
        <MetricPill
          label="سفارش باز"
          value={item.metrics.openOrders}
          tone={item.metrics.openOrders ? 'warning' : 'default'}
        />
      </Grid>
      <Grid size={{ xs: 6 }}>
        <MetricPill
          label="اختلاف موجودی"
          value={item.metrics.stockMismatches}
          tone={item.metrics.stockMismatches ? 'danger' : 'default'}
        />
      </Grid>
      <Grid size={{ xs: 6 }}>
        <MetricPill
          label="بدون بارکد"
          value={item.metrics.missingBarcodes}
          tone={item.metrics.missingBarcodes ? 'warning' : 'default'}
        />
      </Grid>
      <Grid size={{ xs: 6 }}>
        <MetricPill
          label="قفل‌شده فعال"
          value={item.metrics.frozenActiveListings}
          tone={item.metrics.frozenActiveListings ? 'danger' : 'default'}
        />
      </Grid>
      {typeof item.metrics.failedPayments === 'number' ? (
        <Grid size={{ xs: 6 }}>
          <MetricPill
            label="پرداخت ناموفق"
            value={item.metrics.failedPayments}
            tone={item.metrics.failedPayments ? 'danger' : 'default'}
          />
        </Grid>
      ) : null}
      {typeof item.metrics.paymentRequests === 'number' ? (
        <Grid size={{ xs: 6 }}>
          <MetricPill label="درخواست پرداخت" value={item.metrics.paymentRequests} />
        </Grid>
      ) : null}
    </Grid>
  );
}
