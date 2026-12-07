'use client';
import { useAuditLogsViewController } from './index.audit-logs-view-controller';
import { renderAuditLogsView } from './index.audit-logs-view-view';

import {
  Box,
  Button,
  Chip,
  Container,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
  Select,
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
import {
  AddCircleRounded,
  DeleteRounded,
  DownloadRounded,
  EditRounded,
  HistoryRounded,
  VisibilityRounded,
  WarningRounded,
} from '@mui/icons-material';
import { useEffect, useMemo, useState } from 'react';
import useRequestCache from '@/hooks/use-request-cache';

import type { AuditAction, AuditLogItem, AuditSeverity } from './audit-logs-types';
import {
  actionMeta,
  severityMeta,
  dateRangeOptions,
  entityLabel,
  entityLabels,
  fetcher,
  formatDate,
  metaString,
  resolveDateRange,
} from './audit-logs-helpers';
import DetailDialog from './components/DetailDialog';
import { StatCard, TopActors, DailyActivity, AlertsPanel } from './components/AuditPanels';

export default function AuditLogsView() {
  const model = useAuditLogsViewController();
  return renderAuditLogsView(model);
}
