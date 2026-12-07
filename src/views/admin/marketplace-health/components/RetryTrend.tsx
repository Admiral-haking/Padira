import { Grid, Paper, Typography } from '@mui/material';
import { adminCardSx } from '@/components/admin/admin-tokens';

export type RetryTrendItem = { day: string; retryable: number; open: number; resolved: number };

export default function RetryTrend({ trend }: { trend: RetryTrendItem[] }) {
  return (
    <Paper elevation={0} sx={{ ...adminCardSx, p: { xs: 2, md: 2.5 } }}>
      <Typography fontWeight={900}>روند خطاهای قابل retry در ۷ روز اخیر</Typography>
      <Typography variant="caption" color="text.secondary">
        این آمار از لاگ‌های واقعی مارکت‌پلیس و صف همگام‌سازی خوانده می‌شود؛ به‌منزلهٔ موفقیت ارسال
        نیست.
      </Typography>
      <Grid container spacing={1} sx={{ mt: 1 }}>
        {trend.map((item) => (
          <Grid key={item.day} size={{ xs: 12, sm: 6, md: 3, lg: 12 / 7 }}>
            <Paper variant="outlined" sx={{ p: 1.25, textAlign: 'center' }}>
              <Typography variant="caption" color="text.secondary">
                {item.day}
              </Typography>
              <Typography fontWeight={900}>{item.retryable.toLocaleString('fa-IR')}</Typography>
              <Typography variant="caption">
                باز: {item.open.toLocaleString('fa-IR')} · حل‌شده:{' '}
                {item.resolved.toLocaleString('fa-IR')}
              </Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>
    </Paper>
  );
}
