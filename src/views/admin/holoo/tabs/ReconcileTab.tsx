'use client';
import { useReconcileTabController } from './ReconcileTab.reconcile-tab-controller';
import { renderReconcileTab } from './ReconcileTab.reconcile-tab-view';

import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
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
  Typography,
} from '@mui/material';
import { SyncRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { ReconcileRow, ReconcileSummary } from '../types';
import { api, CHUNK_SIZE } from '../utils';

export function ReconcileTab() {
  const model = useReconcileTabController();
  return renderReconcileTab(model);
}
