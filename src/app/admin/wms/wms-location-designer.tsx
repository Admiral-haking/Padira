'use client';
import { useWmsLocationDesignerController } from './wms-location-designer.wms-location-designer-controller';
import { renderWmsLocationDesigner } from './wms-location-designer.wms-location-designer-view';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Alert,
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
import {
  AddLocationAltRounded,
  DeleteRounded,
  EditLocationAltRounded,
  RefreshRounded,
  TuneRounded,
  ViewInArRounded,
} from '@mui/icons-material';
import WmsSimpleLocationDialog, { type EditableLocation } from './wms-simple-location-dialog';

export type LocationRow = EditableLocation;

export type LocationResponse = {
  items: LocationRow[];
  total: number;
};

export const numberFormatter = new Intl.NumberFormat('fa-IR');
export const locationTypes = [
  { value: 'rack', label: 'قفسه' },
  { value: 'pallet', label: 'پالت' },
  { value: 'bulk', label: 'فله‌ای' },
  { value: 'dock', label: 'داک' },
  { value: 'buffer', label: 'بافر' },
  { value: 'cold-room', label: 'سردخانه' },
  { value: 'qc-hold', label: 'کنترل کیفیت' },
];

export default function WmsLocationDesigner() {
  const model = useWmsLocationDesignerController();
  return renderWmsLocationDesigner(model);
}
