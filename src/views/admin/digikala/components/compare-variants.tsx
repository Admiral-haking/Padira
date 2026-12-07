import { useCompareDgkVariantsController } from './compare-variants.compare-dgk-variants-controller';
import { renderCompareDgkVariants } from './compare-variants.compare-dgk-variants-view';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import axios from 'axios';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DGK_SYSTEM_PROMPT } from '../constants/system-prompt';
import { DGK_USER_PROMPT_TEMPLATE } from '../constants/user-prompt-template';
import {
  fetchProductImages,
  downloadAndUploadImagesParallel,
  downloadAndUploadImage,
  analyzeImageWithAI,
} from '@/services/digikala/dgk-image-utils';
import DgkStockPatchControl from './stock-patch-control';
import type { CompareResponse, IPrefix, Props } from './compare-variants-types';
import {
  UNIT_OPTIONS,
  LARGE_VARIANT_COUNT,
  AI_PROMPT_VARIANT_LIMIT,
  IMAGE_UPLOAD_CONCURRENCY,
  cleanImageUrl,
  normalizeGeneratedVariants,
  uploadImagesByUrl,
  RESERVED_CODES_CMP_PREFIX,
} from './compare-variants-helpers';

export default function CompareDgkVariants({
  vendorId,
  productId,
  product,
  productTitle,
  categories,
  types,
  onImported,
}: Props) {
  const model = useCompareDgkVariantsController({
    vendorId,
    productId,
    product,
    productTitle,
    categories,
    types,
    onImported,
  });
  return renderCompareDgkVariants(model);
}
