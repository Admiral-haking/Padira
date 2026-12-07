import { Box, Button, LinearProgress, Stack, Typography } from '@mui/material';
import RouteRoundedIcon from '@mui/icons-material/RouteRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';

import type { Invoice } from '../orders-types';
import {
  buildDekapostTrackingUrl,
  getProgressFallback,
  getProgressIndex,
  progressSteps,
  statusMeta,
} from '../orders-helpers';

export default function OrderProgress({ order }: { order: Invoice }) {
  const meta = statusMeta[order.status] ?? statusMeta.pending;
  const progressIndex = getProgressIndex(order.progress?.current);
  const trackingCode = order.progress?.packagedPostedTrackingNumber?.trim();
  const trackingUrl = buildDekapostTrackingUrl(trackingCode);
  const latestProgress = progressIndex >= 0 ? progressSteps[progressIndex] : null;
  const fallbackProgress = getProgressFallback(order);
  const progressValue =
    progressIndex >= 0 && order.status !== 'pending' && order.status !== 'draft'
      ? ((progressIndex + 1) / progressSteps.length) * 100
      : meta.progress;

  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 2,
        bgcolor: `rgba(var(--mui-palette-${meta.palette}-mainChannel) / 0.055)`,
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Stack spacing={1.25}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1.5}>
          <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 1.5,
                display: 'grid',
                placeItems: 'center',
                bgcolor: `rgba(var(--mui-palette-${meta.palette}-mainChannel) / 0.12)`,
                color: `var(--mui-palette-${meta.palette}-main)`,
              }}
            >
              <RouteRoundedIcon />
            </Box>
            <Stack spacing={0.1} minWidth={0}>
              <Typography variant="body2" fontWeight={900}>
                {latestProgress?.label ?? fallbackProgress.label}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap>
                {latestProgress?.helper ?? fallbackProgress.helper}
              </Typography>
            </Stack>
          </Stack>
          {trackingUrl ? (
            <Button
              component="a"
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="outlined"
              size="small"
              endIcon={<OpenInNewRoundedIcon />}
              sx={{ flexShrink: 0 }}
            >
              رهگیری
            </Button>
          ) : null}
        </Stack>
        <LinearProgress
          variant="determinate"
          value={progressValue}
          sx={{
            height: 6,
            borderRadius: 999,
            backgroundColor: `rgba(var(--mui-palette-${meta.palette}-mainChannel) / 0.12)`,
            '& .MuiLinearProgress-bar': {
              borderRadius: 999,
              backgroundColor: `var(--mui-palette-${meta.palette}-main)`,
            },
          }}
        />
      </Stack>
    </Box>
  );
}
