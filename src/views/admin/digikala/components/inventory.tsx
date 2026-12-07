import { useInventoryController } from './inventory.inventory-controller';
import { renderInventory } from './inventory.inventory-view';
import { DgkInventoryResponse } from '@/services/digikala/inventory';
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
  FormControlLabel,
  LinearProgress,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  Switch,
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
import DialogCloseButton from './dialog-close-button';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { PageJumper } from '@/components/search/pagination';
import ZoomableImage from '@/components/zoomable-image';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import Link from 'next/link';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import StockCell from './StockCell';
import StockDiffBadge from './StockDiffBadge';

// ─── Main Component ──────────────────────────────────────────────────────────

export default function Inventory({ vendorId }: { vendorId: string }) {
  const model = useInventoryController({ vendorId });
  return renderInventory(model);
}
