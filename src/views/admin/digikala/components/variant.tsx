import { useVariantController } from './variant.variant-controller';
import { renderVariant } from './variant.variant-view';
import { DgkVariantsResponse } from '@/services/digikala/products';
import { Get } from '@/services/http/client';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Checkbox,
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
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { DGK_SYSTEM_PROMPT } from '../constants/system-prompt';
import { DGK_USER_PROMPT_TEMPLATE } from '../constants/user-prompt-template';
import Orderly from '@/components/orderly';
import { ContentCopyRounded } from '@mui/icons-material';
import { RefreshButton } from '@/components/refresh';
import DgkStockPatchControl from './stock-patch-control';
import DgkActivationToggle from './activation-toggle';
import {
  fetchProductImages,
  downloadAndUploadImagesParallel,
  downloadAndUploadImage,
  analyzeImageWithAI,
} from '@/services/digikala/dgk-image-utils';
import useLocalStorage from '@/hooks/use-localStorage';
import {
  type IPrefix,
  type VariantFormValue,
  LARGE_VARIANT_COUNT,
  AI_PROMPT_VARIANT_LIMIT,
  GALLERY_IMAGES_NORMAL,
  GALLERY_IMAGES_LARGE,
  VARIANT_IMAGE_CONCURRENCY,
  MAX_AI_EXTRA_IMAGE_UPLOADS,
  DRAFT_KEY_PREFIX,
  RESERVED_CODES_PREFIX,
  UNIT_OPTIONS,
  uniqueStrings,
  cleanImageUrl,
  compactDigikalaVariant,
  variantCodeKey,
  copyTextToClipboard,
  normalizeGeneratedVariants,
  uploadImagesByUrl,
  persistImportDraft,
} from './variant-helpers';

export default function Variant({
  product_id,
  vendorId,
  product,
  categories,
  types,
}: {
  product_id: number;
  vendorId: string;
  product: string;
  categories?: any[];
  types?: any[];
}) {
  const model = useVariantController({ product_id, vendorId, product, categories, types });
  return renderVariant(model);
}
