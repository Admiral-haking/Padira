'use client';
import { useMediaGalleryPickerController } from './media-gallery-picker.media-gallery-picker-controller';
import { renderMediaGalleryPicker } from './media-gallery-picker.media-gallery-picker-view';

import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Pagination,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';

export type MediaItem = {
  id: string;
  filename: string;
  thumbId?: string;
  originalId?: string;
  createdAt?: string;
};

export const faDate = (iso?: string) => {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short' }).format(new Date(iso));
  } catch {
    return '';
  }
};

/**
 * Pick one or more images from the site's media gallery. Grid with lazy-loaded
 * thumbnails, filename search, date sort (newest first), pagination, a preview of
 * the current selection, and confirm. Returns media ids in the SAME format the
 * uploader produces, so callers store them exactly like a direct upload.
 */
export default function MediaGalleryPicker({
  open,
  onClose,
  multiple = false,
  onSelect,
  maxFiles,
}: {
  open: boolean;
  onClose: () => void;
  multiple?: boolean;
  onSelect: (ids: string[]) => void;
  maxFiles?: number;
}) {
  const model = useMediaGalleryPickerController({ open, onClose, multiple, onSelect, maxFiles });
  return renderMediaGalleryPicker(model);
}
