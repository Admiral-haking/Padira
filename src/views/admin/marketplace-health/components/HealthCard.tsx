import { Box, Button, Chip, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { ArrowBackRounded, HubRounded, ReportProblemRounded } from '@mui/icons-material';
import Link from 'next/link';

import type { MarketplaceHealthItem } from '@/services/marketplace/health';
import {
  numberFormatter,
  colorVar,
  colorAlpha,
  statusMeta,
  formatDate,
} from '../marketplace-health-helpers';
import HealthMetricsGrid from './HealthMetricsGrid';
import { adminCardSx } from '@/components/admin/admin-tokens';

export default function HealthCard({ item }: { item: MarketplaceHealthItem }) {
  const meta = statusMeta[item.status];
  const StatusIcon = meta.icon;

  return (
    <Paper
      elevation={0}
      sx={{
        ...adminCardSx,
        height: '100%',
        p: { xs: 2, md: 2.5 },
        borderColor: colorAlpha(meta.colorKey, 0.28),
        overflow: 'hidden',
      }}
    >
      <Stack spacing={2}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
          <Stack direction="row" alignItems="center" spacing={1.25}>
            <Box
              sx={{
                width: 46,
                height: 46,
                borderRadius: 1,
                display: 'grid',
                placeItems: 'center',
                color: colorVar(meta.colorKey),
                bgcolor: colorAlpha(meta.colorKey, 0.13),
                boxShadow: `inset 0 0 0 1px ${colorAlpha(meta.colorKey, 0.18)}`,
              }}
            >
              <HubRounded />
            </Box>
            <Box>
              <Typography variant="h6" fontWeight={900}>
                {item.title}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {item.connected
                  ? `${item.vendors.length.toLocaleString('fa-IR')} فروشنده متصل`
                  : 'اتصال ثبت نشده'}
              </Typography>
            </Box>
          </Stack>
          <Chip
            icon={<StatusIcon />}
            label={meta.label}
            size="small"
            sx={{
              color: colorVar(meta.colorKey),
              bgcolor: colorAlpha(meta.colorKey, 0.12),
              border: '1px solid',
              borderColor: colorAlpha(meta.colorKey, 0.24),
              fontWeight: 800,
              '& .MuiChip-icon': { color: colorVar(meta.colorKey) },
            }}
          />
        </Stack>

        <Box>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 0.75 }}
          >
            <Typography variant="body2" color="text.secondary">
              امتیاز سلامت
            </Typography>
            <Typography
              variant="subtitle2"
              fontWeight={900}
              sx={{ color: colorVar(meta.colorKey) }}
            >
              {numberFormatter.format(item.score)}٪
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={item.score}
            sx={{
              height: 9,
              borderRadius: 99,
              bgcolor: colorAlpha(meta.colorKey, 0.13),
              '& .MuiLinearProgress-bar': {
                bgcolor: colorVar(meta.colorKey),
                borderRadius: 99,
              },
            }}
          />
        </Box>

        <HealthMetricsGrid item={item} />

        <Stack spacing={0.5}>
          <Typography variant="caption" color="text.secondary">
            آخرین به‌روزرسانی موجودی: {formatDate(item.lastSyncAt)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            آخرین سفارش: {formatDate(item.lastOrderAt)}
          </Typography>
        </Stack>

        <Stack spacing={0.75}>
          {item.issues.slice(0, 3).map((issue) => (
            <Stack key={issue} direction="row" spacing={0.75} alignItems="flex-start">
              <ReportProblemRounded
                sx={{ color: colorVar(meta.colorKey), fontSize: 17, mt: 0.1 }}
              />
              <Typography variant="caption" color="text.secondary">
                {issue}
              </Typography>
            </Stack>
          ))}
        </Stack>

        <Button
          component={Link}
          href={item.actionHref}
          variant="outlined"
          endIcon={<ArrowBackRounded />}
          sx={{
            borderRadius: 1,
            borderColor: colorAlpha(meta.colorKey, 0.45),
            color: colorVar(meta.colorKey),
            fontWeight: 800,
            '&:hover': {
              borderColor: colorVar(meta.colorKey),
              bgcolor: colorAlpha(meta.colorKey, 0.08),
            },
          }}
        >
          رفتن به مدیریت {item.title}
        </Button>
      </Stack>
    </Paper>
  );
}
