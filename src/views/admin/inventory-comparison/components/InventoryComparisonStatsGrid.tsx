import { CheckCircleRounded, Inventory2Rounded, WarningAmberRounded } from '@mui/icons-material';
import { Grid } from '@mui/material';

import type { InventoryComparisonResponse, PaletteColorKey } from '../inventory-comparison-types';
import { InventoryComparisonStatCard } from './InventoryComparisonStatCard';

type Stats = InventoryComparisonResponse['stats'];
type Variant = 'ghalb' | 'saraye';
export type InventoryComparisonStatCardModel = {
  label: string;
  value: number;
  colorKey: PaletteColorKey;
  icon: typeof Inventory2Rounded;
  filter?: { status: string; service?: string };
};

export function buildInventoryComparisonStatCards(
  stats: Stats,
  variant: Variant,
): InventoryComparisonStatCardModel[] {
  const general = [
    { label: 'کل تنوع‌ها', value: stats.total, colorKey: 'info' as const, icon: Inventory2Rounded },
    {
      label: variant === 'ghalb' ? 'خطای موجودی سایت' : 'اختلاف با سرویس',
      value: variant === 'ghalb' ? (stats.availabilityIssue ?? 0) : stats.mismatch,
      colorKey: variant === 'ghalb' ? ('warning' as const) : ('error' as const),
      icon: WarningAmberRounded,
    },
    ...(variant === 'ghalb'
      ? []
      : [
          {
            label: 'خطای موجودی سایت',
            value: stats.availabilityIssue ?? 0,
            colorKey: 'warning' as const,
            icon: WarningAmberRounded,
          },
        ]),
    {
      label: 'ریسک بحرانی',
      value: stats.criticalRisk ?? 0,
      colorKey: 'error' as const,
      icon: WarningAmberRounded,
    },
    {
      label: 'ریسک هشدار',
      value: stats.warningRisk ?? 0,
      colorKey: 'warning' as const,
      icon: WarningAmberRounded,
    },
    {
      label: 'تماماً رزروشده',
      value: stats.fullyReserved ?? 0,
      colorKey: 'info' as const,
      icon: Inventory2Rounded,
    },
    {
      label: 'متصل به سرویس',
      value: stats.linked,
      colorKey: 'success' as const,
      icon: CheckCircleRounded,
    },
    {
      label: 'بدون اتصال',
      value: stats.unlinked,
      colorKey: 'warning' as const,
      icon: WarningAmberRounded,
    },
    {
      label: 'اتصال ناقص',
      value: stats.partial ?? 0,
      colorKey: 'warning' as const,
      icon: WarningAmberRounded,
    },
  ];

  if (variant === 'ghalb') {
    return [
      {
        label: 'اختلاف موجودی دیجی‌کالا',
        value: stats.digikalaMismatch ?? 0,
        colorKey: 'error',
        icon: WarningAmberRounded,
        filter: { status: 'mismatch', service: 'digikala' },
      },
      {
        label: 'اختلاف موجودی اسنپ',
        value: stats.snappMismatch ?? 0,
        colorKey: 'error',
        icon: WarningAmberRounded,
        filter: { status: 'mismatch', service: 'snapp' },
      },
      {
        label: 'اختلاف موجودی باسلام',
        value: stats.basalaamMismatch ?? 0,
        colorKey: 'error',
        icon: WarningAmberRounded,
        filter: { status: 'mismatch', service: 'basalaam' },
      },
      ...general,
    ];
  }

  return general;
}

export function InventoryComparisonStatsGrid({
  stats,
  variant,
  onFilter,
}: {
  stats?: Stats;
  variant: Variant;
  onFilter?: (filter: { status: string; service?: string }) => void;
}) {
  const cards = buildInventoryComparisonStatCards(
    stats ?? { total: 0, mismatch: 0, linked: 0, unlinked: 0 },
    variant,
  );

  return (
    <Grid container spacing={1.5}>
      {cards.map((card) => (
        <Grid key={card.label} size={{ xs: 12, sm: 6, lg: variant === 'ghalb' ? 3 : 3 }}>
          <InventoryComparisonStatCard
            {...card}
            icon={<card.icon />}
            onClick={card.filter && onFilter ? () => onFilter(card.filter!) : undefined}
          />
        </Grid>
      ))}
    </Grid>
  );
}
