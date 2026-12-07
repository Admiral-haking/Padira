'use client';

import Link from 'next/link';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { CloseRounded, HistoryRounded, SyncRounded } from '@mui/icons-material';

import { ServiceCell, SiteStockCell } from '../index';
import SyncPayloadPanel from './SyncPayloadPanel';
import { numberFormatter, serviceLabels } from '../inventory-comparison-helpers';
import { buildComparisonRowState } from '../inventory-comparison-row-state';
import type { InventoryComparisonItem, ServiceName } from '../inventory-comparison-types';

const SERVICES: ServiceName[] = ['digikala', 'snapp', 'basalaam'];

/**
 * Full picture of one row without leaving the list. Before this, inspecting a
 * mismatch meant opening the variant editor in a new tab and losing the filters
 * and selection you had built up.
 */
export default function ComparisonDetailDrawer({
  item,
  syncing,
  onClose,
  onSync,
}: {
  item: InventoryComparisonItem | null;
  syncing: boolean;
  onClose: () => void;
  onSync: (variantId: string) => void;
}) {
  const state = item ? buildComparisonRowState(item) : null;

  return (
    <Drawer
      anchor="left"
      open={Boolean(item)}
      onClose={onClose}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 460 }, p: 2 } } }}
    >
      {item && state ? (
        <Stack spacing={1.75}>
          <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={1}>
            <Box minWidth={0}>
              <Typography variant="subtitle1" fontWeight={900} sx={{ overflowWrap: 'anywhere' }}>
                {item.title}
              </Typography>
              <Typography variant="caption" color="text.secondary" dir="ltr" display="block">
                بارکد: {item.barcode || 'N/A'} | SKU: {item.sku || 'N/A'}
              </Typography>
            </Box>
            <IconButton size="small" onClick={onClose} aria-label="بستن">
              <CloseRounded />
            </IconButton>
          </Stack>

          <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
            {state.statusItems.map((status) => (
              <Chip
                key={status.key}
                size="small"
                color={status.color}
                variant={status.warning ? 'filled' : 'outlined'}
                label={status.label}
              />
            ))}
          </Stack>

          {item.inventoryRiskReasons?.length ? (
            <Alert severity={state.riskLevel === 'critical' ? 'error' : 'warning'}>
              <Stack component="ul" sx={{ m: 0, pr: 2 }} spacing={0.25}>
                {item.inventoryRiskReasons.map((reason) => (
                  <Typography key={reason} component="li" variant="caption">
                    {reason}
                  </Typography>
                ))}
              </Stack>
            </Alert>
          ) : null}

          <Divider textAlign="right">
            <Typography variant="caption" color="text.secondary">
              موجودی سایت
            </Typography>
          </Divider>
          <SiteStockCell item={item} />

          <Divider textAlign="right">
            <Typography variant="caption" color="text.secondary">
              مارکت‌پلیس‌ها
            </Typography>
          </Divider>
          {SERVICES.map((service) => (
            <Stack key={service} spacing={0.5}>
              <Typography variant="caption" fontWeight={800}>
                {serviceLabels[service].label}
              </Typography>
              <ServiceCell item={item} service={service} />
            </Stack>
          ))}

          <Divider textAlign="right">
            <Typography variant="caption" color="text.secondary">
              آخرین ارسال از سایت
            </Typography>
          </Divider>
          <SyncPayloadPanel item={item} />

          <Divider />
          <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
            <Typography variant="caption" color="text.secondary">
              نسخه موجودی: {numberFormatter.format(item.inventoryVersion ?? 0)}
            </Typography>
            {item.lastStockChangeReason ? (
              <Typography variant="caption" color="text.secondary">
                آخرین علت: {item.lastStockChangeReason}
              </Typography>
            ) : null}
          </Stack>

          <Stack direction="row" gap={1}>
            <Button
              variant="contained"
              startIcon={<SyncRounded />}
              disabled={syncing || state.syncBlocked}
              title={state.availabilityIssue ? 'ابتدا خطای موجودی سایت را اصلاح کنید.' : undefined}
              onClick={() => onSync(item.variantId)}
              sx={{ flex: 1 }}
            >
              {syncing ? 'در حال همگام‌سازی…' : 'همگام‌سازی'}
            </Button>
            <Button
              variant="outlined"
              component={Link}
              target="_blank"
              href={`/admin/inventory-events/${item.variantId}`}
              startIcon={<HistoryRounded />}
            >
              تاریخچه
            </Button>
          </Stack>
        </Stack>
      ) : null}
    </Drawer>
  );
}
