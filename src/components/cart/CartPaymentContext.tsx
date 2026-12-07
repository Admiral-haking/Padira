'use client';

import { Box, Button, Grid, Paper, Stack, Typography } from '@mui/material';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';

export function CartPaymentContext({
  addressSummary,
  shippingSummary,
  onEditShipping,
}: {
  addressSummary: string;
  shippingSummary: string;
  onEditShipping: () => void;
}) {
  return (
    <Grid size={{ xs: 12, md: 4 }} sx={{ display: { xs: 'none', md: 'block' } }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1, md: 1.6 },
          borderRadius: 1.6,
          border: 1,
          borderColor: 'divider',
          boxShadow: 'none',
        }}
      >
        <Stack spacing={{ xs: 1.1, md: 1.35 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
            <Stack
              gap={0.5}
              sx={{
                p: 1.1,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
              }}
            >
              <Stack direction="row" alignItems="center" gap={0.75}>
                <LocationOnRoundedIcon color="primary" fontSize="small" />
                <Typography variant="body2" fontWeight={850}>
                  آدرس تحویل
                </Typography>
              </Stack>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  lineHeight: 1.8,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {addressSummary || 'آدرس ثبت نشده است.'}
              </Typography>
              <Button
                size="small"
                variant="text"
                onClick={onEditShipping}
                sx={{ alignSelf: 'flex-start', minHeight: 44, px: 1, fontWeight: 800 }}
              >
                اصلاح ارسال
              </Button>
            </Stack>
            <Stack
              gap={0.5}
              sx={{
                p: 1.1,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
              }}
            >
              <Stack direction="row" alignItems="center" gap={0.75}>
                <LocalShippingRoundedIcon color="success" fontSize="small" />
                <Typography variant="body2" fontWeight={850}>
                  ارسال
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.8 }}>
                {shippingSummary}
              </Typography>
            </Stack>
          </Box>
        </Stack>
      </Paper>
    </Grid>
  );
}
