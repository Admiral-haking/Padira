'use client';
import { useSnappPayUpdateDialogController } from './SnappPayUpdateDialog.snapp-pay-update-dialog-controller';
import { renderSnappPayUpdateDialog } from './SnappPayUpdateDialog.snapp-pay-update-dialog-view';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import TrendingDownRoundedIcon from '@mui/icons-material/TrendingDownRounded';

import type { InvoiceLineView } from './InvoiceLinesTable';
import { formatToman } from '../constants';
import {
  type SnappPayUpdatePayload,
  type SnappPayUpdateSummary,
  toNonNegativeInt,
  toPositiveInt,
  seedDraft,
} from './snapppay-update-helpers';

export type { SnappPayUpdatePayload, SnappPayUpdateSummary };

export type SnappPayUpdateDialogProps = {
  open: boolean;
  lines: InvoiceLineView[];
  defaultCartId: string | number;
  defaultDiscountAmountToman: number;
  defaultExternalSourceAmountToman: number;
  defaultShippingAmountToman: number;
  defaultTaxAmountToman: number;
  /**
   * Exact reconstruction of the original SnappPay gateway request (amounts in
   * toman). When provided it seeds the form directly, so the initial computed
   * "final amount" reconciles to the original order amount instead of being
   * re-derived from invoice fields. Falls back to building from `lines`.
   */
  initialPayload?: SnappPayUpdatePayload | null;
  originalAmountToman: number;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: SnappPayUpdatePayload, summary: SnappPayUpdateSummary) => void;
};

export default function SnappPayUpdateDialog({
  open,
  lines,
  defaultCartId,
  defaultDiscountAmountToman,
  defaultExternalSourceAmountToman,
  defaultShippingAmountToman,
  defaultTaxAmountToman,
  initialPayload,
  originalAmountToman,
  isSubmitting,
  onClose,
  onSubmit,
}: SnappPayUpdateDialogProps) {
  const model = useSnappPayUpdateDialogController({
    open,
    lines,
    defaultCartId,
    defaultDiscountAmountToman,
    defaultExternalSourceAmountToman,
    defaultShippingAmountToman,
    defaultTaxAmountToman,
    initialPayload,
    originalAmountToman,
    isSubmitting,
    onClose,
    onSubmit,
  });
  return renderSnappPayUpdateDialog(model);
}
