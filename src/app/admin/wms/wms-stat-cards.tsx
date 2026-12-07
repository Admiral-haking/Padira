'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useState } from 'react';
import { Grid, Paper, Skeleton, Stack, Typography } from '@mui/material';
import {
  Inventory2Rounded,
  WarehouseRounded,
  WarningAmberRounded,
  EventBusyRounded,
} from '@mui/icons-material';

const numberFormatter = new Intl.NumberFormat('fa-IR');

type Totals = { totalSkus: number; totalUnits: number; lowStock: number };

function StatCard({
  icon,
  label,
  value,
  color,
  loading,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  loading: boolean;
}) {
  return (
    <Paper sx={{ p: 2, height: '100%', borderInlineStart: '4px solid', borderColor: color }}>
      <Stack direction="row" alignItems="center" spacing={1.5}>
        {icon}
        <Stack>
          <Typography color="text.secondary" variant="body2">
            {label}
          </Typography>
          {loading ? (
            <Skeleton width={64} height={40} />
          ) : (
            <Typography variant="h4" fontWeight={900}>
              {numberFormatter.format(value)}
            </Typography>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}

export default function WmsStatCards({ refreshSignal = 0 }: { refreshSignal?: number }) {
  const [totals, setTotals] = useState<Totals | null>(null);
  const [expiring, setExpiring] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      axiosRequest('/api/admin/wms/inventory?limit=1', { credentials: 'include' }).then((r) =>
        r.json(),
      ),
      axiosRequest('/api/admin/wms/expiring?days=30', { credentials: 'include' }).then((r) =>
        r.json(),
      ),
    ])
      .then(([inv, exp]) => {
        if (cancelled) return;
        setTotals(inv?.totals ?? null);
        setExpiring(Array.isArray(exp?.data) ? exp.data.length : 0);
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 6, md: 3 }}>
        <StatCard
          icon={<WarehouseRounded color="primary" fontSize="large" />}
          label="کل SKU‌ها"
          value={totals?.totalSkus ?? 0}
          color="primary.main"
          loading={loading}
        />
      </Grid>
      <Grid size={{ xs: 6, md: 3 }}>
        <StatCard
          icon={<Inventory2Rounded color="success" fontSize="large" />}
          label="مجموع موجودی"
          value={totals?.totalUnits ?? 0}
          color="success.main"
          loading={loading}
        />
      </Grid>
      <Grid size={{ xs: 6, md: 3 }}>
        <StatCard
          icon={<WarningAmberRounded color="warning" fontSize="large" />}
          label="هشدار کمبود موجودی"
          value={totals?.lowStock ?? 0}
          color="warning.main"
          loading={loading}
        />
      </Grid>
      <Grid size={{ xs: 6, md: 3 }}>
        <StatCard
          icon={<EventBusyRounded color="error" fontSize="large" />}
          label="نزدیک انقضا (۳۰ روز)"
          value={expiring ?? 0}
          color="error.main"
          loading={loading}
        />
      </Grid>
    </Grid>
  );
}
