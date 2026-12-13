'use client';
import { useVariantsSpecController } from './variants-spec.variants-spec-controller';
import { renderVariantsSpec } from './variants-spec.variants-spec-view';
import { RefreshButton } from '@/components/refresh';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { PageJumper } from '@/components/search/pagination';
import ZoomableImage from '@/components/zoomable-image';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import type { VariantItem, VariantsPager, VariantsData } from './variants-spec-types';
import { VariantActions } from './variants-spec';
import { dgkColorName } from './variant-helpers';

import type { useVariantRowController } from './variants-spec.variant-row-controller';

type Model = ReturnType<typeof useVariantRowController>;

export function renderVariantRow(model: Model) {
  const {
    v,
    index,
    vendorId,
    onUpdated,
    selected,
    onToggleSelect,
    dialog,
    setDialog,
    inputVal,
    setInputVal,
    busy,
    setBusy,
    priceInToman,
    callProxy,
    openStock,
    openPrice,
    handleUpdateStock,
    handleUpdatePrice,
  } = model;
  return (
    <>
      <TableRow sx={{ opacity: v.is_archived ? 0.45 : 1 }} selected={selected}>
        <TableCell padding="checkbox">
          <Checkbox
            size="small"
            checked={selected}
            disabled={v.is_archived}
            onChange={(e) => onToggleSelect(e.target.checked)}
            inputProps={{ 'aria-label': `انتخاب ${v.title}` }}
          />
        </TableCell>
        <TableCell>
          <Typography variant="caption">{index}</Typography>
        </TableCell>
        <TableCell>
          <Stack direction="row" gap={1} alignItems="flex-start">
            <ZoomableImage
              src={v.image_src}
              width={48}
              height={48}
              alt={v.title}
              style={{ marginTop: 2 }}
            />
            <Stack spacing={0.2}>
              <Typography
                variant="body2"
                component={Link}
                href={v.product_url ?? '#'}
                target="_blank"
                sx={{
                  color: 'text.primary',
                  textDecoration: 'none',
                  '&:hover': { textDecoration: 'underline' },
                }}
              >
                {v.title || v.product_title}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                واریانت: {v.product_variant_id}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                بارکد: {v.supplier_code || '—'}
              </Typography>
            </Stack>
          </Stack>
        </TableCell>
        <TableCell>
          <Stack spacing={0.25} alignItems="flex-start">
            <Typography variant="body2" fontWeight={700}>
              {priceInToman.toLocaleString('fa-IR')}
            </Typography>
            <Tooltip title="ویرایش قیمت و مهلت تحویل">
              <Chip
                size="small"
                icon={<EditRoundedIcon sx={{ fontSize: '12px !important' }} />}
                label="ویرایش"
                variant="outlined"
                clickable
                onClick={openPrice}
                sx={{ fontSize: 11 }}
              />
            </Tooltip>
          </Stack>
        </TableCell>
        <TableCell>
          <Stack spacing={0.4}>
            <Chip
              size="small"
              label={`فروشنده: ${(v.marketplace_seller_stock ?? 0).toLocaleString('fa-IR')}`}
              color={v.marketplace_seller_stock > 0 ? 'success' : 'error'}
              variant="outlined"
            />
            {v.warehouse_stock > 0 && (
              <Chip
                size="small"
                label={`انبار: ${v.warehouse_stock.toLocaleString('fa-IR')}`}
                color="info"
                variant="outlined"
              />
            )}
            {v.on_the_way_stock > 0 && (
              <Chip
                size="small"
                label={`در راه: ${v.on_the_way_stock.toLocaleString('fa-IR')}`}
                color="warning"
                variant="outlined"
              />
            )}
          </Stack>
        </TableCell>
        <TableCell>
          <Stack direction="row" gap={0.5} flexWrap="wrap" alignItems="center">
            <Chip
              size="small"
              label={v.active ? 'فعال' : 'غیرفعال'}
              color={v.active ? 'success' : 'error'}
            />
            {v.is_archived && <Chip size="small" label="آرشیو" />}
            {v.is_buy_box_winner && <Chip size="small" label="برنده بای‌باکس" color="primary" />}
            {v.is_in_promotion && <Chip size="small" label="تخفیف" color="warning" />}
          </Stack>
        </TableCell>
        <TableCell>
          <Stack spacing={0.4}>
            {dgkColorName(v) && (
              <Typography variant="caption" color="text.secondary">
                رنگ: {dgkColorName(v)}
              </Typography>
            )}
            {v.sku_config?.size && (
              <Typography variant="caption" color="text.secondary">
                سایز: {v.sku_config.size}
              </Typography>
            )}
            {v.lead_time > 0 && (
              <Typography variant="caption" color="text.secondary">
                {v.lead_time} روز آماده‌سازی
              </Typography>
            )}
          </Stack>
        </TableCell>
        <TableCell align="center">
          <VariantActions
            variant={v}
            vendorId={vendorId}
            onUpdated={onUpdated}
            onOpenStock={openStock}
            onOpenPrice={openPrice}
          />
        </TableCell>
      </TableRow>

      {/* Stock dialog — MUI Dialog uses portal so DOM position doesn't matter */}
      <Dialog open={dialog === 'stock'} onClose={() => setDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ position: 'relative', pr: 6 }}>
          به‌روزرسانی موجودی
          <DialogCloseButton onClose={() => setDialog(null)} disabled={busy} />
        </DialogTitle>
        <DialogContent>
          <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
            {v.title} — فعلی: {(v.marketplace_seller_stock ?? 0).toLocaleString('fa-IR')}
          </Typography>
          <TextField
            fullWidth
            size="small"
            type="number"
            label="موجودی جدید"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            slotProps={{ input: { inputProps: { min: 0, step: 1 } } }}
            autoFocus
            onKeyDown={(e) => e.key === 'Enter' && handleUpdateStock()}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)} disabled={busy}>
            لغو
          </Button>
          <Button variant="contained" onClick={handleUpdateStock} disabled={busy}>
            {busy ? <CircularProgress size={16} /> : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Price dialog */}
      <Dialog open={dialog === 'price'} onClose={() => setDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ position: 'relative', pr: 6 }}>
          ویرایش قیمت
          <DialogCloseButton onClose={() => setDialog(null)} disabled={busy} />
        </DialogTitle>
        <DialogContent>
          <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
            {v.title} — قیمت فعلی: {priceInToman.toLocaleString('fa-IR')} تومان
          </Typography>
          <Stack spacing={2}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="قیمت جدید (تومان)"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              slotProps={{ input: { inputProps: { min: 1, step: 1000 } } }}
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleUpdatePrice()}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)} disabled={busy}>
            لغو
          </Button>
          <Button variant="contained" onClick={handleUpdatePrice} disabled={busy}>
            {busy ? <CircularProgress size={16} /> : 'ذخیره'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
