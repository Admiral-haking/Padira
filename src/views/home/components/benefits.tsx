import { Box, Stack, Typography } from '@mui/material';

import { surfaceCardSx } from '@/theme/surface-tokens';

type Benefit = { key: string; label: string; path: string };

/**
 * Store guarantees.
 *
 * Static by design: these are promises the shop makes, not catalogue data, so
 * they do not belong in the database — an operator changing "۷ روز ضمانت
 * بازگشت" is a policy change that should go through a deploy, not a form.
 *
 * Icons are inline paths rather than an icon font so the strip costs no extra
 * request and cannot flash unstyled.
 */
const BENEFITS: Benefit[] = [
  {
    key: 'delivery',
    label: 'ارسال سریع به سراسر کشور',
    path: 'M3 13.5V7a1 1 0 0 1 1-1h9v9H7.7a2.5 2.5 0 0 0-4.4 0zm10-6h3.6l2.4 3v3.5h-1.3a2.5 2.5 0 0 0-4.4 0H13zM6 17.5a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 0 0-2.4 0m9.6 0a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 0 0-2.4 0',
  },
  {
    key: 'authentic',
    label: 'ضمانت اصالت کالا',
    path: 'M12 2.5l7 3v5.6c0 4.3-2.9 8.1-7 9.4c-4.1-1.3-7-5.1-7-9.4V5.5zm-1 12.1l5-5l-1.4-1.4L11 11.8L9.4 10.2L8 11.6z',
  },
  {
    key: 'refund',
    label: 'بازگشت وجه در صورت مغایرت',
    path: 'M3 6h18v12H3zm2 2v8h14V8zm2 2h5v1.5H7zm0 3h3v1.5H7zm8.5-1.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3',
  },
  {
    key: 'support',
    label: 'پشتیبانی پاسخ‌گو',
    path: 'M12 3a8 8 0 0 0-8 8v4.5A2.5 2.5 0 0 0 6.5 18H8v-6H6v-1a6 6 0 1 1 12 0v1h-2v6h1.5A2.5 2.5 0 0 0 20 15.5V11a8 8 0 0 0-8-8',
  },
];

export default function Benefits() {
  return (
    <Box sx={{ ...surfaceCardSx, px: { xs: 1, md: 2 }, py: { xs: 1, md: 1.25 } }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))',
          },
          gap: { xs: 0.75, md: 1.5 },
        }}
      >
        {BENEFITS.map((benefit) => (
          <Stack
            key={benefit.key}
            direction="row"
            alignItems="center"
            gap={0.75}
            sx={{ minWidth: 0, textAlign: 'start' }}
          >
            <Box
              aria-hidden
              sx={{
                flexShrink: 0,
                width: { xs: 28, md: 34 },
                height: { xs: 28, md: 34 },
                display: 'grid',
                placeItems: 'center',
                borderRadius: '50%',
                bgcolor: 'grey.100',
                color: 'success.main',
              }}
            >
              <Box component="svg" viewBox="0 0 24 24" sx={{ width: 18, height: 18 }}>
                <path fill="currentColor" d={benefit.path} />
              </Box>
            </Box>
            <Typography
              sx={{
                minWidth: 0,
                fontSize: { xs: 10.5, md: 12 },
                fontWeight: 500,
                lineHeight: 1.5,
                color: 'text.primary',
              }}
            >
              {benefit.label}
            </Typography>
          </Stack>
        ))}
      </Box>
    </Box>
  );
}
