'use client';
import { useAiImageDialogController } from './index.ai-image-dialog-controller';
import { renderAiImageDialog } from './index.ai-image-dialog-view';

import React, { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  alpha,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogProps,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  ImageList,
  ImageListItem,
  ImageListItemBar,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import { useDropzone } from 'react-dropzone';
import { toast } from 'sonner';
import { DEFAULT_AI_IMAGE_SYSTEM_PROMPT } from '@/ai/constants';
import useLocalStorage from '@/hooks/use-localStorage';

import {
  type BaseImage,
  type EditedItem,
  type PromptOption,
  sanitizeFileNameSegment,
  buildGeneratedFileName,
} from './ai-image-helpers';

export type Props = {
  open: boolean;
  onClose: () => void;
  onSave: (files: FileList) => Promise<any>;
  sampleMediaIds?: string[];
} & Omit<DialogProps, 'open' | 'onClose'>;

export default function AiImageDialog({
  open,
  onClose,
  onSave,
  sampleMediaIds = [],
  ...rest
}: Props) {
  const model = useAiImageDialogController({ open, onClose, onSave, sampleMediaIds, ...rest });
  return renderAiImageDialog(model);
}
