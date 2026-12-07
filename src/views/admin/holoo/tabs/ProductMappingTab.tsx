'use client';
import { useProductMappingTabController } from './ProductMappingTab.product-mapping-tab-controller';
import { renderProductMappingTab } from './ProductMappingTab.product-mapping-tab-view';

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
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
import { CheckCircleRounded, ErrorRounded, RefreshRounded, SyncRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { HolooProduct, HGroup } from '../types';
import { api } from '../utils';
import { SearchBar } from '../components';

export function ProductMappingTab() {
  const model = useProductMappingTabController();
  return renderProductMappingTab(model);
}
