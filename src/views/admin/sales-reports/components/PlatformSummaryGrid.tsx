import { Box, Paper, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import type { SalesReportResponse } from '../sales-report.types';
import { formatNumber, formatToman } from '../sales-report.utils';

export default function PlatformSummaryGrid({
  rows,
}: {
  rows: SalesReportResponse['platformSummary'];
}) {
  return (
    <Paper elevation={0} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
      <Stack direction="row" alignItems="center" gap={1} mb={1.5}>
        <StorefrontRoundedIcon color="primary" fontSize="small" />
        <Typography variant="subtitle2" fontWeight={950}>
          تفکیک فروش بر اساس پلتفرم و غرفه
        </Typography>
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 1,
        }}
      >
        {rows.length ? (
          rows.map((row) => (
            <Box
              key={`${row.platform}:${row.vendorId}`}
              sx={(theme) => ({
                p: 1.5,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                bgcolor: alpha(theme.palette.background.default, 0.55),
              })}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                <Typography variant="subtitle2" fontWeight={900}>
                  {row.platformLabel}
                </Typography>
                <TrendingUpRoundedIcon color="success" fontSize="small" />
              </Stack>
              <Typography variant="caption" color="text.secondary" component="div" noWrap>
                {row.vendorLabel}
              </Typography>
              <Typography variant="body2" fontWeight={900} sx={{ mt: 0.75 }}>
                {formatToman(row.revenue)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatNumber(row.units)} فروش | {formatNumber(row.orders)} سفارش
              </Typography>
            </Box>
          ))
        ) : (
          <Typography variant="body2" color="text.secondary">
            در این بازه فروشی برای پلتفرم‌ها ثبت نشده است.
          </Typography>
        )}
      </Box>
    </Paper>
  );
}
