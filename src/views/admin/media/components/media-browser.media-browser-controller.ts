'use client';

import { axiosRequest } from '@/utils/axios-request';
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
import {
  SCOPE_LABELS,
  KIND_LABELS,
  MEDIA_SCOPE_OPTIONS,
  MediaBrowserProps,
  getPreviewUrl,
  formatRelative,
  MediaCard,
} from './media-browser';

export function useMediaBrowserController({
  items,
  filters,
  total,
  page,
  pages,
  pageSize,
}: MediaBrowserProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = useState(filters.q);
  const [ownerInput, setOwnerInput] = useState(filters.owner);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MediaListItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(filters.q);
  }, [filters.q]);

  useEffect(() => {
    setOwnerInput(filters.owner);
  }, [filters.owner]);

  const updateParams = useCallback(
    (updates: Record<string, string | undefined>, { resetPage = true } = {}) => {
      const params = new URLSearchParams(searchParams?.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (value && value.length > 0) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      });
      if (resetPage) {
        params.delete('page');
      }
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname || '', { scroll: true });
    },
    [pathname, router, searchParams],
  );

  const handleFilterSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const payload: Record<string, string | undefined> = {};
      const query = searchInput.trim();
      const owner = ownerInput.trim();
      payload.q = query || undefined;
      payload.owner = owner || undefined;
      updateParams(payload);
    },
    [ownerInput, searchInput, updateParams],
  );

  const handleResetFilters = () => {
    setSearchInput('');
    setOwnerInput('');
    updateParams({ q: undefined, owner: undefined, scope: undefined, kind: undefined });
  };

  const handleScopeChange = (value: FilterScope) => {
    updateParams({ scope: value === 'all' ? undefined : value });
  };

  const handleKindChange = (value: FilterKind) => {
    updateParams({ kind: value === 'all' ? undefined : value });
  };

  const handleCopy = async (item: MediaListItem) => {
    const url = `${window.location.origin}/api/media/${item.originalId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('لینک فایل در کلیپ‌بورد کپی شد.');
    } catch (err) {
      console.error('Clipboard copy failed', err);
      toast.error('کپی لینک موفق نبود.');
    }
  };

  const handleDelete = async (item: MediaListItem) => {
    if (!confirm(`آیا از حذف «${item.filename}» مطمئن هستید؟`)) {
      return;
    }
    setDeletingId(item.id);
    try {
      const response = await axiosRequest(`/api/media/${item.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || response.statusText);
      }
      toast.success('رسانه با موفقیت حذف شد.');
      router.refresh();
    } catch (err) {
      console.error('Failed to delete media', err);
      const message = err instanceof Error ? err.message : 'حذف رسانه ناموفق بود.';
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  const relativeSummary = useMemo(
    () => formatRelative(items.length, total, page, pageSize),
    [items.length, page, pageSize, total],
  );

  const defaultUploadScope: MediaScope =
    filters.scope === 'all' ? 'gallery' : (filters.scope as MediaScope);

  return {
    items,
    filters,
    total,
    page,
    pages,
    pageSize,
    router,
    pathname,
    searchParams,
    searchInput,
    setSearchInput,
    ownerInput,
    setOwnerInput,
    uploadOpen,
    setUploadOpen,
    selectedItem,
    setSelectedItem,
    deletingId,
    setDeletingId,
    updateParams,
    handleFilterSubmit,
    handleResetFilters,
    handleScopeChange,
    handleKindChange,
    handleCopy,
    handleDelete,
    relativeSummary,
    defaultUploadScope,
  };
}
