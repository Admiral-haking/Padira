'use client';
import { useSalesDocsTabController } from './SalesDocsTab.sales-docs-tab-controller';
import { renderSalesDocsTab } from './SalesDocsTab.sales-docs-tab-view';

import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'sonner';
import { api } from '../utils';

export function SalesDocsTab() {
  const model = useSalesDocsTabController();
  return renderSalesDocsTab(model);
}
