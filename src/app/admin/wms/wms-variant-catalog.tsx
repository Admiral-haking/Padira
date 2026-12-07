'use client';
import { useWmsVariantCatalogController } from './wms-variant-catalog.wms-variant-catalog-controller';
import { renderWmsVariantCatalog } from './wms-variant-catalog.wms-variant-catalog-view';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { EditRounded, FilterAltRounded, ImageNotSupportedRounded } from '@mui/icons-material';
import { displayColorName } from '@/services/catalog/product-color';

export type VariantCatalogItem = {
  productId: string;
  variantId: string;
  title: string;
  brand?: string;
  productStatus: string;
  sku?: string;
  barcode?: string;
  active: boolean;
  attributeValues?: Array<{ key: string; value: unknown }>;
  colorName?: string;
  colorSwatches?: string[];
  price?: { amount: number; model: string; unitOfMeasure?: string };
  offer?: { amount: number };
  inventory?: { quantity: number; lowStockThreshold?: number; trackingUnit?: string };
  mediaIds?: string[];
  image?: { id?: string | null; originalId?: string | null; thumbId?: string | null };
  lowStock: boolean;
  editUrl: string;
  productUrl: string;
};

export type VariantCatalogResponse = {
  items: VariantCatalogItem[];
  total: number;
  stats: {
    totalVariants: number;
    totalStock: number;
    outOfStock: number;
    lowStock: number;
    missingImages: number;
  };
  page: number;
  limit: number;
};

export const numberFormatter = new Intl.NumberFormat('fa-IR');

export function attributeText(item: VariantCatalogItem) {
  const values = item.attributeValues ?? [];
  if (!values.length) return displayColorName(item.colorName) || item.colorName || '-';
  return values
    .map((attr) => {
      const value =
        typeof attr.value === 'object' && attr.value && 'name' in attr.value
          ? String((attr.value as { name?: unknown }).name ?? '')
          : String(attr.value ?? '');
      return `${attr.key === 'color' ? 'رنگ' : attr.key}: ${attr.key === 'color' ? displayColorName(value) || value : value}`;
    })
    .join('، ');
}

export default function WmsVariantCatalog() {
  const model = useWmsVariantCatalogController();
  return renderWmsVariantCatalog(model);
}
