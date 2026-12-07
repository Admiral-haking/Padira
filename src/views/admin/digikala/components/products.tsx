import { useProductsDgkController } from './products.products-dgk-controller';
import { renderProductsDgk } from './products.products-dgk-view';
import Orderly from '@/components/orderly';
import { RefreshButton } from '@/components/refresh';
import { DgkProductsResponse } from '@/services/digikala/products';
import { Get } from '@/services/http/client';
import {
  Box,
  Alert,
  Button,
  Checkbox,
  Chip,
  Container,
  LinearProgress,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Skeleton,
} from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import Link from 'next/link';
import { useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import Variant from './variant';
import { CategoryListItem } from '../../catalog/categories';
import axios from 'axios';
import CompareDgkVariants from './compare-variants';
import BecomeSellerDialog from './become-seller-dialog';
import BulkBecomeSellerDialog, { type BulkProduct } from './bulk-become-seller-dialog';
import { REQUEST_TIMEOUT_MS, getJsonWithRetry } from './products-helpers';

export default function ProductsDgk({ vendorId }: { vendorId: string }) {
  const model = useProductsDgkController({ vendorId });
  return renderProductsDgk(model);
}
