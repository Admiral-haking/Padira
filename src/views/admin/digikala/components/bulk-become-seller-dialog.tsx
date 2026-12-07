'use client';
import { useBulkBecomeSellerDialogController } from './bulk-become-seller-dialog.bulk-become-seller-dialog-controller';
import { renderBulkBecomeSellerDialog } from './bulk-become-seller-dialog.bulk-become-seller-dialog-view';

import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';

export interface BulkProduct {
  product_id: number;
  title: string;
}

export type RowStatus =
  | 'pending'
  | 'running'
  | 'done'
  | 'partial'
  | 'pending_reconciliation'
  | 'error'
  | 'needs_input'
  | 'skipped';

export interface TransferVariantResult {
  jobId?: string;
  operationId?: string;
  attempts?: number;
  targetVendor: string;
  product_variant_id?: number;
  supplier_code?: string;
  color?: string;
  size?: string;
  ok: boolean;
  safeToRetry?: boolean;
  status?: number;
  code?: string;
  created?: string;
  outcome?: 'verified' | 'already_exists' | 'pending_reconciliation' | 'failed' | 'blocked';
  readback?: { verified?: boolean; [key: string]: unknown };
  jobStatus?: string;
  progress?: { total?: number; completed?: number; succeeded?: number; failed?: number };
  requestDiagnostics?: {
    fields?: string[];
    variantTheme?: string;
    themeValueCount?: number;
    sizeGuideFieldCount?: number;
    hasWarranty?: boolean;
  };
  message: string;
  raw?: unknown;
}

export interface ProgressRow {
  product_id: number;
  title: string;
  status: RowStatus;
  message?: string;
  created?: number;
  total?: number;
  variantResults?: TransferVariantResult[];
}

export interface SourceVariant {
  product_variant_id: number;
  price?: number;
  stock?: number;
  price_sale?: number;
  marketplace_seller_stock?: number;
  supplier_code?: string;
  site_supplier_code?: string;
  sku_config?: { color?: string; size?: string };
  color?: string;
  size?: string;
  size_guide?: unknown;
  sizeGuide?: unknown;
  sizes?: unknown;
  theme_values?: unknown;
  color_id?: string | number;
  size_id?: string | number;
  source_color_id?: string | number;
  source_size_id?: string | number;
  warranty_id?: string | number;
  shipping_type?: string;
  site?: string;
  lead_time?: string | number;
  is_active?: boolean | number | string;
  maximum_per_order?: number;
  order_limit?: number;
  active?: boolean;
  variant_active?: boolean | number | string;
}

/**
 * Bulk "become seller": transfer many products to one target Digikala panel.
 *
 * The per-product become-seller flow is slow (DGK rate limits + per-variant
 * pacing) and would time out as one batch request, so we drive it from the
 * client: for each product we fetch its source variants and POST the existing
 * /api/digikala/become-seller submit, one at a time, showing live progress.
 * Each product is listed using its own current variant data — there is no
 * per-variant editing here (that stays in the single-product dialog).
 */
export default function BulkBecomeSellerDialog({
  open,
  onClose,
  products,
  sourceVendorId,
}: {
  open: boolean;
  onClose: () => void;
  products: BulkProduct[];
  sourceVendorId: string;
}) {
  const model = useBulkBecomeSellerDialogController({ open, onClose, products, sourceVendorId });
  return renderBulkBecomeSellerDialog(model);
}
