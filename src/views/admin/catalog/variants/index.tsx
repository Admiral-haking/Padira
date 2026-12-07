'use client';
import { useVariantsViewController } from './index.variants-view-controller';
import { renderVariantsView } from './index.variants-view-view';

import SearchBox from '@/components/search';
import ListFilterBar from '@/components/admin/list-filter-bar';
import AppPagination from '@/components/search/pagination';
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
  IconButton,
  InputAdornment,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { VariantResponse } from './type';
import { Get, PATCH } from '@/services/http/client';
import { toast } from 'sonner';
import Link from 'next/link';

import { RefreshButton } from '@/components/refresh';
import { normalizeStock } from '@/lib/stock';
import ZoomableImage from '@/components/zoomable-image';
import { ContentCopyRounded, PriceChange, TuneRounded } from '@mui/icons-material';
import MarketplaceControls, { MarketplaceBadges } from './marketplace-controls';
import type { Props, WithPage } from './variants-types';
import { sortVariantsAndDataByDisplayNameMatch } from './variants-helpers';
import JalaliDateField from '@/components/jalali-date-field';
import { toEnglishDigits } from '@/lib/jalali';

export function parseLocalizedNumber(value: unknown, fallback = 0) {
  const normalized = toEnglishDigits(String(value ?? ''))
    .replace(/[,\s٬،]/g, '')
    .trim();
  if (!normalized) return fallback;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function VariantsView({ onSelect, search }: Props) {
  const model = useVariantsViewController({ onSelect, search });
  const [assistantVariant, setAssistantVariant] = useState<VariantResponse | null>(null);
  return renderVariantsView(model, assistantVariant, setAssistantVariant);
}
