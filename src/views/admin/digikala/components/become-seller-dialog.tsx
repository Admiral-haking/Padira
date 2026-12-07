'use client';
import { useBecomeSellerDialogController } from './become-seller-dialog.become-seller-dialog-controller';
import { renderBecomeSellerDialog } from './become-seller-dialog.become-seller-dialog-view';

import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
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
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';

export interface SourceVariant {
  product_variant_id: number;
  title?: string;
  image_src?: string;
  price_sale?: number;
  marketplace_seller_stock?: number;
  price?: number;
  stock?: number;
  supplier_code?: string;
  site_supplier_code?: string;
  active?: boolean;
  sku_config?: { color?: string; size?: string };
  maximum_per_order?: number;
  order_limit?: number;
  color?: string;
  size?: string;
  size_guide?: unknown;
  sizeGuide?: unknown;
  sizes?: unknown;
  theme_values?: unknown;
  color_id?: number;
  size_id?: number;
  source_color_id?: number;
  source_size_id?: number;
  warranty_id?: number | string;
  shipping_type?: string;
  site?: string;
  lead_time?: number | string;
  is_active?: boolean | number | string;
}

export interface RowState {
  product_variant_id: number;
  title: string;
  image_src?: string;
  price: string;
  stock: string;
  seller_code: string;
  color: string;
  size: string;
  color_id?: string;
  size_id?: string;
  source_color_id?: string | number;
  source_size_id?: string | number;
  warranty_id?: number | string;
  shipping_type?: string;
  site?: string;
  lead_time?: number | string;
  is_active?: boolean | number | string;
  sizes?: unknown;
  order_limit: number;
  active: boolean;
  size_guide?: unknown;
  theme_values?: unknown;
}

export default function BecomeSellerDialog({
  productId,
  productTitle,
  sourceVendorId,
}: {
  productId: number;
  productTitle: string;
  sourceVendorId: string;
}) {
  const model = useBecomeSellerDialogController({ productId, productTitle, sourceVendorId });
  return renderBecomeSellerDialog(model);
}
