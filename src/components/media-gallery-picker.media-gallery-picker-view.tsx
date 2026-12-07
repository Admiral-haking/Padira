'use client';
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
import { MediaItem, faDate } from './media-gallery-picker';

import type { useMediaGalleryPickerController } from './media-gallery-picker.media-gallery-picker-controller';

type Model = ReturnType<typeof useMediaGalleryPickerController>;

export function renderMediaGalleryPicker(model: Model) {
  const {
    open,
    onClose,
    multiple,
    onSelect,
    maxFiles,
    items,
    setItems,
    loading,
    setLoading,
    page,
    setPage,
    pages,
    setPages,
    q,
    setQ,
    debouncedQ,
    setDebouncedQ,
    selected,
    setSelected,
    toggle,
    selectedList,
    confirm,
  } = model;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        انتخاب از گالری سایت
        <IconButton
          aria-label="بستن"
          onClick={onClose}
          sx={{
            position: 'absolute',
            insetInlineEnd: 8,
            top: 8,
            width: 44,
            height: 44,
            bgcolor: 'rgba(255,255,255,.82)',
            border: '1px solid',
            borderColor: 'divider',
            '&:hover': { bgcolor: 'common.white' },
          }}
        >
          <CloseRoundedIcon sx={{ fontSize: 20 }} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack gap={1.5}>
          <TextField
            size="small"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جست‌وجو بر اساس نام فایل..."
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : items.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
              {debouncedQ ? `برای «${debouncedQ}» تصویری یافت نشد.` : 'تصویری در گالری نیست.'}
            </Typography>
          ) : (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'repeat(3, 1fr)',
                  sm: 'repeat(5, 1fr)',
                  md: 'repeat(6, 1fr)',
                },
                gap: 1,
              }}
            >
              {items.map((it) => {
                const isSel = selected.has(it.id);
                return (
                  <Tooltip
                    key={it.id}
                    title={`${it.filename}${it.createdAt ? ` · ${faDate(it.createdAt)}` : ''}`}
                  >
                    <Box
                      onClick={() => toggle(it.id)}
                      sx={{
                        position: 'relative',
                        aspectRatio: '1 / 1',
                        borderRadius: 1,
                        overflow: 'hidden',
                        border: 2,
                        borderColor: isSel ? 'primary.main' : 'divider',
                        cursor: 'pointer',
                        '&:hover': { borderColor: 'primary.light' },
                      }}
                    >
                      <Box
                        component="img"
                        src={`/api/media/${it.thumbId || it.id}?type=thumb`}
                        loading="lazy"
                        alt={it.filename}
                        sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      {isSel && (
                        <CheckCircleRoundedIcon
                          color="primary"
                          sx={{
                            position: 'absolute',
                            top: 2,
                            insetInlineEnd: 2,
                            bgcolor: 'background.paper',
                            borderRadius: '50%',
                          }}
                        />
                      )}
                    </Box>
                  </Tooltip>
                );
              })}
            </Box>
          )}

          {pages > 1 && (
            <Stack alignItems="center">
              <Pagination size="small" page={page} count={pages} onChange={(_, p) => setPage(p)} />
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto', pl: 1 }}>
          {selectedList.length > 0
            ? `${selectedList.length.toLocaleString('fa-IR')} تصویر انتخاب شده`
            : 'تصویری انتخاب نشده'}
        </Typography>
        <Button onClick={onClose}>انصراف</Button>
        <Button variant="contained" onClick={confirm} disabled={!selectedList.length}>
          افزودن {selectedList.length > 0 ? `(${selectedList.length.toLocaleString('fa-IR')})` : ''}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
