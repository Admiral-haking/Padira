'use client';
import { useWmsSimpleLocationDialogController } from './wms-simple-location-dialog.wms-simple-location-dialog-controller';
import { renderWmsSimpleLocationDialog } from './wms-simple-location-dialog.wms-simple-location-dialog-view';

import { useEffect, useState, type FormEvent } from 'react';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';

export type EditableLocation = {
  _id: string;
  warehouseCode: string;
  zoneCode: string;
  aisleCode: string;
  rackCode: string;
  bayCode: string;
  tierCode: string;
  binCode: string;
  type: string;
  position: { x: number; y: number; z: number };
  rotationY?: number;
  dimensions: { width: number; height: number; depth: number };
  capacity?: { maxUnits?: number; maxWeightKg?: number };
  active: boolean;
};

export const locationTypes = [
  ['rack', 'قفسه معمولی'],
  ['pallet', 'جای پالت'],
  ['bulk', 'فضای فله‌ای'],
  ['dock', 'محل بارگیری'],
  ['buffer', 'محل انتظار'],
  ['cold-room', 'سردخانه'],
  ['qc-hold', 'کنترل کیفیت'],
  ['aisle', 'راهرو'],
  ['row', 'ردیف'],
  ['shelf', 'طبقه مستقل'],
  ['column', 'ستون ساختمان'],
  ['wall', 'دیوار'],
];

export const sizes = {
  small: { label: 'کوچک', width: 1, height: 1, depth: 0.8 },
  medium: { label: 'متوسط', width: 2, height: 1.2, depth: 1 },
  large: { label: 'بزرگ', width: 4, height: 1.8, depth: 1.5 },
};

export const emptyForm = {
  warehouseCode: 'MAIN',
  zoneCode: 'عمومی',
  aisleCode: 'A',
  rackCode: 'قفسه-۱',
  bayCode: '۱',
  tierCode: '۱',
  binCode: '',
  type: 'rack',
  x: 0,
  y: 0.6,
  z: 0,
  width: 2,
  height: 1.2,
  depth: 1,
  rotationY: 0,
  maxUnits: 80,
  maxWeightKg: 0,
};

export default function WmsSimpleLocationDialog({
  open,
  location,
  defaultWarehouseCode,
  onClose,
  onSaved,
}: {
  open: boolean;
  location: EditableLocation | null;
  defaultWarehouseCode: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const model = useWmsSimpleLocationDialogController({
    open,
    location,
    defaultWarehouseCode,
    onClose,
    onSaved,
  });
  return renderWmsSimpleLocationDialog(model);
}
