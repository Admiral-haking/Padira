import {
  CheckCircleRounded,
  Inventory2Rounded,
  LocalShippingRounded,
  ReportProblemRounded,
} from '@mui/icons-material';
import { Grid } from '@mui/material';
import SummaryCard from './SummaryCard';

type Summary = {
  healthy: number;
  warning: number;
  totalOpenOrders: number;
  totalStockMismatches: number;
};

export default function HealthSummaryGrid({ summary }: { summary: Summary }) {
  const cards = [
    {
      icon: <CheckCircleRounded />,
      label: 'سرویس سالم',
      value: summary.healthy,
      colorKey: 'success' as const,
    },
    {
      icon: <ReportProblemRounded />,
      label: 'نیازمند توجه',
      value: summary.warning,
      colorKey: 'warning' as const,
    },
    {
      icon: <LocalShippingRounded />,
      label: 'سفارش باز',
      value: summary.totalOpenOrders,
      colorKey: 'info' as const,
    },
    {
      icon: <Inventory2Rounded />,
      label: 'اختلاف موجودی',
      value: summary.totalStockMismatches,
      colorKey: 'error' as const,
    },
  ];
  return (
    <Grid container spacing={1.5}>
      {cards.map((card) => (
        <Grid key={card.label} size={{ xs: 12, sm: 6, lg: 3 }}>
          <SummaryCard {...card} />
        </Grid>
      ))}
    </Grid>
  );
}
