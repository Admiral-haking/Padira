'use client';
import { RefreshButton } from '@/components/refresh';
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
  FormControlLabel,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import LocalOfferRoundedIcon from '@mui/icons-material/LocalOfferRounded';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { PageJumper } from '@/components/search/pagination';
import type { Promotion, PromotionVariant, EligibleVariant } from './promotions-spec-types';
import { formatDate, toman, STATUS_LABELS, callProxy } from './promotions-spec-helpers';
import { JoinVariantsDialog, PromotionRow } from './promotions-spec';

import type { usePromotionVariantsController } from './promotions-spec.promotion-variants-controller';

type Model = ReturnType<typeof usePromotionVariantsController>;

export function renderPromotionVariants(model: Model) {
  const {
    vendorId,
    promotion,
    items,
    setItems,
    loading,
    setLoading,
    error,
    setError,
    joinOpen,
    setJoinOpen,
    selected,
    setSelected,
    bulkBusy,
    setBulkBusy,
    abortRef,
    load,
    handleDelete,
    selectedCount,
    allSelected,
    toggleOne,
    handleBulkDelete,
  } = model;
  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 1 }} />}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 1.5 }}
        flexWrap="wrap"
        gap={1}
      >
        <Stack direction="row" alignItems="center" gap={1}>
          {items.length > 0 && (
            <FormControlLabel
              sx={{ m: 0 }}
              control={
                <Checkbox
                  size="small"
                  checked={allSelected}
                  indeterminate={selectedCount > 0 && !allSelected}
                  onChange={(e) =>
                    setSelected(e.target.checked ? new Set(items.map((v) => v.id)) : new Set())
                  }
                />
              }
              label={<Typography variant="caption">انتخاب همه</Typography>}
            />
          )}
          <Typography variant="subtitle2" color="text.secondary">
            {items.length} واریانت در این کمپین
          </Typography>
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap">
          {selectedCount > 0 && (
            <Button
              size="small"
              variant="contained"
              color="error"
              disabled={bulkBusy}
              startIcon={
                bulkBusy ? <CircularProgress size={14} color="inherit" /> : <DeleteRoundedIcon />
              }
              onClick={handleBulkDelete}
            >
              حذف گروهی ({selectedCount.toLocaleString('fa-IR')})
            </Button>
          )}
          <RefreshButton disabled={loading} onClick={load} />
          <Button
            size="small"
            variant="outlined"
            startIcon={<AddRoundedIcon />}
            onClick={() => setJoinOpen(true)}
          >
            افزودن واریانت
          </Button>
        </Stack>
      </Stack>
      {error && (
        <Typography variant="body2" color="error">
          {error}
        </Typography>
      )}
      <Stack spacing={1}>
        {items.map((v) => {
          const st = STATUS_LABELS[v.status ?? ''] ?? {
            label: v.status ?? '—',
            color: 'default' as const,
          };
          return (
            <Stack
              key={v.id}
              direction="row"
              gap={1.5}
              alignItems="center"
              sx={{
                p: 1.5,
                border: 1,
                borderColor: selected.has(v.id) ? 'primary.main' : 'divider',
                borderRadius: 1.5,
              }}
            >
              <Checkbox
                size="small"
                sx={{ p: 0.5 }}
                checked={selected.has(v.id)}
                onChange={(e) => toggleOne(v.id, e.target.checked)}
                inputProps={{ 'aria-label': `انتخاب ${v.product_title ?? v.variant_title}` }}
              />
              {v.product_image && (
                <Box
                  component="img"
                  src={v.product_image}
                  width={40}
                  height={40}
                  sx={{ borderRadius: 0.5, flexShrink: 0 }}
                />
              )}
              <Stack flex={1} spacing={0.2}>
                <Typography variant="body2" fontWeight={600}>
                  {v.product_title ?? v.variant_title}
                </Typography>
                <Stack direction="row" gap={1}>
                  {v.selling_price && (
                    <Typography variant="caption" color="text.secondary">
                      {toman(v.selling_price)} تومان
                    </Typography>
                  )}
                  {v.discount_percent && (
                    <Chip
                      size="small"
                      label={`${v.discount_percent}% تخفیف`}
                      color="primary"
                      variant="outlined"
                    />
                  )}
                  <Chip size="small" label={st.label} color={st.color} />
                </Stack>
              </Stack>
              <Tooltip title="حذف از کمپین">
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => handleDelete(v.id ?? v.variant_id)}
                >
                  <DeleteRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          );
        })}
        {!loading && items.length === 0 && !error && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
            هیچ واریانتی در این کمپین نیست
          </Typography>
        )}
      </Stack>

      <JoinVariantsDialog
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        vendorId={vendorId}
        promotion={promotion}
        onJoined={load}
      />
    </Box>
  );
}
