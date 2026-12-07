'use client';
import { useMediaBrowserController } from './media-browser.media-browser-controller';
import { renderMediaBrowser } from './media-browser.media-browser-view';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import AppPagination from '@/components/search/pagination';
import MediaUploadDialog from './media-upload-dialog';
import MediaDetailsDialog from './media-details-dialog';
import type { FilterKind, FilterScope, MediaFilterState, MediaListItem } from '../types';
import type { MediaScope } from '@/types';

export const SCOPE_LABELS: Record<FilterScope, string> = {
  all: 'همه محدوده‌ها',
  gallery: 'گالری',
  attachment: 'ضمیمه',
  avatar: 'آواتار',
};

export const KIND_LABELS: Record<FilterKind, string> = {
  all: 'همه انواع',
  image: 'تصویر',
  file: 'فایل',
};

export const MEDIA_SCOPE_OPTIONS: { value: MediaScope; label: string }[] = [
  { value: 'gallery', label: 'گالری' },
  { value: 'attachment', label: 'ضمیمه' },
  { value: 'avatar', label: 'آواتار' },
];

export interface MediaBrowserProps {
  items: MediaListItem[];
  filters: MediaFilterState;
  total: number;
  page: number;
  pages: number;
  pageSize: number;
}

export function getPreviewUrl(item: MediaListItem): string | null {
  if (item.kind !== 'image') {
    return null;
  }
  if (item.thumbId) {
    return `/api/media/${item.thumbId}`;
  }
  if (item.mobileId) {
    return `/api/media/${item.mobileId}`;
  }
  return `/api/media/${item.originalId}`;
}

export function formatRelative(
  newItemsLength: number,
  total: number,
  page: number,
  pageSize: number,
): string {
  if (total === 0) {
    return 'هیچ رسانه‌ای یافت نشد.';
  }
  const start = (page - 1) * pageSize + 1;
  const end = start + newItemsLength - 1;
  return `نمایش ${start.toLocaleString('fa-IR')} تا ${end.toLocaleString('fa-IR')} از مجموع ${total.toLocaleString(
    'fa-IR',
  )} رسانه`;
}

export function MediaCard({
  item,
  onCopy,
  onDelete,
  onOpenDetails,
  deleting,
}: {
  item: MediaListItem;
  onCopy: (item: MediaListItem) => void;
  onDelete: (item: MediaListItem) => void;
  onOpenDetails: (item: MediaListItem) => void;
  deleting: boolean;
}) {
  const previewUrl = getPreviewUrl(item);
  const downloadUrl = `/api/media/${item.originalId}?download=1`;
  return (
    <Card
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box
        sx={{
          position: 'relative',
          pt: '70%',
          bgcolor: 'background.default',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        {previewUrl ? (
          <Box
            component="img"
            src={previewUrl}
            alt={item.filename}
            loading="lazy"
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        ) : (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'text.secondary',
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width={48} height={48} viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M19 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5a2 2 0 0 0-2-2m0 16H5V5h14zM13 7h-2v6h6v-2h-4z"
                opacity={0.5}
              ></path>
              <path fill="currentColor" d="M13 13V7h-2v6zm0 0H7v2h6z"></path>
            </svg>
          </Box>
        )}
      </Box>
      <CardContent sx={{ flexGrow: 1 }}>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <Chip label={SCOPE_LABELS[item.scope]} size="small" />
            <Chip
              label={KIND_LABELS[item.kind]}
              size="small"
              color={item.kind === 'image' ? 'primary' : 'default'}
            />
          </Stack>
          <Tooltip title={item.filename}>
            <Typography variant="subtitle1" noWrap>
              {item.filename}
            </Typography>
          </Tooltip>
          <Typography variant="body2" color="text.secondary">
            نوع فایل: {item.contentType}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            شناسه: {item.id}
          </Typography>
        </Stack>
      </CardContent>
      <Divider />
      <CardActions sx={{ justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1}>
          <Tooltip title="جزئیات">
            <IconButton aria-label="جزئیات رسانه" onClick={() => onOpenDetails(item)}>
              <svg xmlns="http://www.w3.org/2000/svg" width={22} height={22} viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M12 7a1.25 1.25 0 1 1 0-2.5A1.25 1.25 0 0 1 12 7m1 11.25a1 1 0 0 1-2 0V11a1 1 0 0 1 2 0z"
                ></path>
                <path
                  fill="currentColor"
                  d="M12 22A10 10 0 1 1 12 2a10 10 0 0 1 0 20m0-2a8 8 0 1 0 0-16a8 8 0 0 0 0 16"
                  opacity={0.5}
                ></path>
              </svg>
            </IconButton>
          </Tooltip>
          <Tooltip title="کپی لینک">
            <IconButton aria-label="کپی لینک" onClick={() => onCopy(item)}>
              <svg xmlns="http://www.w3.org/2000/svg" width={22} height={22} viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M9 9a5 5 0 0 1 8.66-3.54l.88.88a1 1 0 0 1-1.42 1.42l-.88-.88A3 3 0 0 0 11 9a3 3 0 0 0 4.24 2.83a1 1 0 0 1 1.1 1.66A5 5 0 0 1 9 9m6 6a5 5 0 0 1-8.66 3.54l-.88-.88a1 1 0 0 1 1.42-1.42l.88.88A3 3 0 0 0 13 15a3 3 0 0 0-4.24-2.83a1 1 0 0 1-1.1-1.66A5 5 0 0 1 15 15"
                  opacity={0.5}
                ></path>
                <path
                  fill="currentColor"
                  d="M19 11.5a1 1 0 0 1-1-1V9a6 6 0 0 0-12 0v1.5a1 1 0 0 1-2 0V9a8 8 0 0 1 16 0v1.5a1 1 0 0 1-1 1M6 12.5v3a1 1 0 0 1-2 0v-3a1 1 0 0 1 2 0m16 0v3a1 1 0 0 1-2 0v-3a1 1 0 0 1 2 0"
                ></path>
              </svg>
            </IconButton>
          </Tooltip>
          <Tooltip title="دانلود فایل">
            <IconButton
              aria-label="دانلود فایل"
              component="a"
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width={22} height={22} viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M12 15a1 1 0 0 1-.71-.29l-3-3a1 1 0 0 1 1.42-1.42L11 11.59V5a1 1 0 0 1 2 0v6.59l1.29-1.3a1 1 0 1 1 1.42 1.42l-3 3A1 1 0 0 1 12 15"
                ></path>
                <path
                  fill="currentColor"
                  d="M19 21H5a3 3 0 0 1-3-3v-3a1 1 0 0 1 2 0v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3a1 1 0 1 1 2 0v3a3 3 0 0 1-3 3"
                  opacity={0.5}
                ></path>
              </svg>
            </IconButton>
          </Tooltip>
        </Stack>
        <Tooltip title="حذف رسانه">
          <span>
            <IconButton
              aria-label="حذف رسانه"
              onClick={() => onDelete(item)}
              disabled={deleting}
              color="error"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width={22} height={22} viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M4 7h16v13a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"
                  opacity={0.5}
                ></path>
                <path
                  fill="currentColor"
                  d="M21 4a1 1 0 0 1-1 1h-1.09l-1.07 1.6A1 1 0 0 1 17 7H7a1 1 0 0 1-.84-.45L5.09 5H4a1 1 0 1 1 0-2h5V2a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1h5a1 1 0 0 1 1 1M9 2v1h6V2z"
                ></path>
                <path
                  fill="currentColor"
                  d="M10 10a1 1 0 0 1 1 1v6a1 1 0 0 1-2 0v-6a1 1 0 0 1 1-1m4 0a1 1 0 0 1 1 1v6a1 1 0 0 1-2 0v-6a1 1 0 0 1 1-1"
                ></path>
              </svg>
            </IconButton>
          </span>
        </Tooltip>
      </CardActions>
    </Card>
  );
}

export default function MediaBrowser({
  items,
  filters,
  total,
  page,
  pages,
  pageSize,
}: MediaBrowserProps) {
  const model = useMediaBrowserController({ items, filters, total, page, pages, pageSize });
  return renderMediaBrowser(model);
}
