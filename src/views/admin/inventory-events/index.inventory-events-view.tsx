'use client';

import Link from 'next/link';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { ArrowBackRounded, RefreshRounded } from '@mui/icons-material';

import TimelineEntry from './components/TimelineEntry';
import { EVENT_TYPE_LABELS, type EventTypeFilter } from './inventory-events-types';
import type { useInventoryEventsController } from './index.inventory-events-controller';

type Model = ReturnType<typeof useInventoryEventsController>;

const FILTERS: EventTypeFilter[] = ['movement', 'audit', 'alert'];

export function renderInventoryEvents(model: Model) {
  const {
    variantId,
    variant,
    counts,
    events,
    groups,
    types,
    toggleType,
    error,
    isLoading,
    isLoadingMore,
    hasMore,
    refresh,
    loadMore,
  } = model;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
      <Stack spacing={2.5}>
        <Paper
          elevation={0}
          sx={{ p: { xs: 2, md: 3 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
        >
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between">
            <Box minWidth={0}>
              <Typography variant="h4" fontWeight={950}>
                تاریخچه موجودی
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {variant?.title || variantId}
              </Typography>
              <Stack direction="row" gap={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
                <Chip
                  size="small"
                  variant="outlined"
                  label={`بارکد: ${variant?.barcode || 'N/A'}`}
                />
                <Chip size="small" variant="outlined" label={`SKU: ${variant?.sku || 'N/A'}`} />
                <Chip
                  size="small"
                  color="info"
                  variant="outlined"
                  label={`نسخه: ${variant?.inventory?.inventoryVersion ?? 0}`}
                />
                {variant?.inventory?.lastStockChangeReason ? (
                  <Chip
                    size="small"
                    color="warning"
                    variant="outlined"
                    label={`آخرین علت: ${variant.inventory.lastStockChangeReason}`}
                  />
                ) : null}
              </Stack>
            </Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems="flex-start">
              <Button
                variant="outlined"
                startIcon={<RefreshRounded />}
                disabled={isLoading}
                onClick={refresh}
              >
                به‌روزرسانی
              </Button>
              <Button
                component={Link}
                href="/admin/inventory-risk"
                startIcon={<ArrowBackRounded />}
              >
                برگشت به ریسک‌ها
              </Button>
            </Stack>
          </Stack>
        </Paper>

        <Stack direction="row" gap={0.75} flexWrap="wrap" useFlexGap alignItems="center">
          {FILTERS.map((type) => (
            <Chip
              key={type}
              size="small"
              clickable
              color={types.includes(type) ? 'primary' : 'default'}
              variant={types.includes(type) ? 'filled' : 'outlined'}
              onClick={() => toggleType(type)}
              label={
                counts
                  ? `${EVENT_TYPE_LABELS[type]} (${
                      type === 'movement'
                        ? counts.movements
                        : type === 'audit'
                          ? counts.audits
                          : counts.alerts
                    })`
                  : EVENT_TYPE_LABELS[type]
              }
            />
          ))}
          <Typography variant="caption" color="text.secondary">
            {events.length} رویداد بارگذاری شده
          </Typography>
        </Stack>

        {error ? <Alert severity="error">{error}</Alert> : null}
        {isLoading ? <LinearProgress /> : null}

        {groups.map((group) => (
          <Stack key={group.day} spacing={1}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Chip size="small" label={group.label} sx={{ fontWeight: 700 }} />
              <Box sx={{ flex: 1, height: '1px', bgcolor: 'divider' }} />
            </Stack>
            {/* The rail: a single line behind the markers of this day's entries. */}
            <Stack
              spacing={1.25}
              sx={{
                position: 'relative',
                '&::before': {
                  content: '""',
                  position: 'absolute',
                  insetInlineStart: 15,
                  top: 12,
                  bottom: 12,
                  width: '2px',
                  bgcolor: 'divider',
                },
              }}
            >
              {group.events.map((event) => (
                <TimelineEntry key={`${event.type}:${event.id}`} event={event} />
              ))}
            </Stack>
          </Stack>
        ))}

        {!isLoading && !events.length ? (
          <Alert severity="info">هنوز رویدادی برای این تنوع ثبت نشده است.</Alert>
        ) : null}

        {hasMore ? (
          <Button
            variant="outlined"
            onClick={loadMore}
            disabled={isLoadingMore}
            sx={{ alignSelf: 'center' }}
          >
            {isLoadingMore ? 'در حال بارگذاری…' : 'رویدادهای قدیمی‌تر'}
          </Button>
        ) : null}
      </Stack>
    </Container>
  );
}
