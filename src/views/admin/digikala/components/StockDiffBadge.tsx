import { Chip, Tooltip, Typography } from '@mui/material';

/**
 * Color-coded comparison between the site/warehouse quantity and the Digikala
 * seller stock:
 *   ✓ green   — equal
 *   ▴ orange  — warehouse has more than Digikala (DGK under-stocked)
 *   ▾ yellow  — seller (DGK) has more than warehouse (over-listed)
 */
export default function StockDiffBadge({
  warehouse,
  dgk,
}: {
  warehouse?: number | null;
  dgk: number;
}) {
  if (warehouse == null) {
    return (
      <Typography variant="caption" color="text.secondary">
        —
      </Typography>
    );
  }
  const diff = warehouse - dgk;
  const equal = diff === 0;
  const warehouseMore = diff > 0;

  const color: 'success' | 'warning' | undefined = equal
    ? 'success'
    : warehouseMore
      ? 'warning'
      : undefined; // seller-more uses custom yellow sx below
  const icon = equal ? '✓' : warehouseMore ? '▴' : '▾';
  const tip = equal
    ? 'موجودی انبار و دیجی‌کالا برابر است'
    : warehouseMore
      ? `انبار ${Math.abs(diff).toLocaleString('fa-IR')} عدد بیشتر از دیجی‌کالا دارد`
      : `دیجی‌کالا ${Math.abs(diff).toLocaleString('fa-IR')} عدد بیشتر از انبار دارد`;

  return (
    <Tooltip title={tip}>
      <Chip
        size="small"
        color={color}
        variant={equal ? 'filled' : 'outlined'}
        sx={
          !equal && !warehouseMore
            ? {
                bgcolor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.15)',
                color: 'var(--mui-palette-warning-dark)',
                borderColor: 'var(--mui-palette-warning-main)',
              }
            : undefined
        }
        label={`${icon} انبار: ${warehouse.toLocaleString('fa-IR')}`}
      />
    </Tooltip>
  );
}
