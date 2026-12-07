'use client';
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

import type { useMediaBrowserController } from './media-browser.media-browser-controller';

type Model = ReturnType<typeof useMediaBrowserController>;

export function renderMediaBrowser(model: Model) {
  const {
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
  } = model;
  return (
    <>
      <Stack spacing={3}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
        >
          <Stack spacing={0.5}>
            <Typography variant="h4">گالری رسانه</Typography>
            <Typography variant="body2" color="text.secondary">
              {relativeSummary}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} justifyContent={{ xs: 'flex-start', sm: 'flex-end' }}>
            <Button variant="contained" onClick={() => setUploadOpen(true)}>
              آپلود رسانه جدید
            </Button>
          </Stack>
        </Stack>

        <Paper component="form" onSubmit={handleFilterSubmit} sx={{ p: 2.5 }}>
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                label="جست‌وجو در نام فایل"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                fullWidth
              />
              <TextField
                label="شناسه مالک (اختیاری)"
                value={ownerInput}
                onChange={(event) => setOwnerInput(event.target.value)}
                fullWidth
              />
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <FormControl fullWidth>
                <InputLabel id="scope-filter-label">محدوده</InputLabel>
                <Select
                  labelId="scope-filter-label"
                  label="محدوده"
                  value={filters.scope}
                  onChange={(event) => handleScopeChange(event.target.value as FilterScope)}
                >
                  {(
                    [
                      { value: 'all', label: SCOPE_LABELS.all },
                      { value: 'gallery', label: SCOPE_LABELS.gallery },
                      { value: 'attachment', label: SCOPE_LABELS.attachment },
                      { value: 'avatar', label: SCOPE_LABELS.avatar },
                    ] as Array<{ value: FilterScope; label: string }>
                  ).map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl fullWidth>
                <InputLabel id="kind-filter-label">نوع فایل</InputLabel>
                <Select
                  labelId="kind-filter-label"
                  label="نوع فایل"
                  value={filters.kind}
                  onChange={(event) => handleKindChange(event.target.value as FilterKind)}
                >
                  {(
                    [
                      { value: 'all', label: KIND_LABELS.all },
                      { value: 'image', label: KIND_LABELS.image },
                      { value: 'file', label: KIND_LABELS.file },
                    ] as Array<{ value: FilterKind; label: string }>
                  ).map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>
            <Stack direction="row" spacing={1} justifyContent="flex-end">
              <Button type="submit" variant="contained">
                اعمال فیلترها
              </Button>
              <Button variant="text" onClick={handleResetFilters}>
                پاک‌سازی فیلترها
              </Button>
            </Stack>
          </Stack>
        </Paper>

        {items.length === 0 ? (
          <Paper
            sx={{
              p: 6,
              textAlign: 'center',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <Typography variant="h6">رسانه‌ای برای نمایش وجود ندارد.</Typography>
            <Typography variant="body2" color="text.secondary">
              از دکمه «آپلود رسانه جدید» برای افزودن اولین فایل استفاده کنید یا فیلترهای فعلی را
              تغییر دهید.
            </Typography>
            <Button variant="outlined" onClick={() => setUploadOpen(true)}>
              آپلود رسانه
            </Button>
          </Paper>
        ) : (
          <Grid container spacing={3}>
            {items.map((item) => (
              <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={item.id}>
                <MediaCard
                  item={item}
                  onCopy={handleCopy}
                  onDelete={handleDelete}
                  onOpenDetails={setSelectedItem}
                  deleting={deletingId === item.id}
                />
              </Grid>
            ))}
          </Grid>
        )}

        {pages > 1 ? (
          <Stack direction="row" justifyContent="center">
            <AppPagination page={page} pages={pages} />
          </Stack>
        ) : null}
      </Stack>

      <MediaUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        defaultScope={defaultUploadScope}
        scopeOptions={MEDIA_SCOPE_OPTIONS}
        onUploaded={(count) => {
          toast.success(`${count.toLocaleString('fa-IR')} رسانه جدید افزوده شد.`);
          router.refresh();
        }}
      />

      <MediaDetailsDialog
        open={Boolean(selectedItem)}
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />
    </>
  );
}
