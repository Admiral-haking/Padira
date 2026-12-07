'use client';

import { Box, Button, Stack, Typography } from '@mui/material';

export type ProductCreationGalleryItem = {
  _id?: string;
  id?: string;
  originalId?: string;
  thumbId?: string;
  mobileId?: string;
  filename?: string;
};

type ProductCreationGalleryProps = {
  items: ProductCreationGalleryItem[];
  loading: boolean;
  onSelect: (item: ProductCreationGalleryItem) => void;
  onUpload: (file: File) => Promise<void>;
  onUploadError: (error: unknown) => void;
};

export function ProductCreationGallery({
  items,
  loading,
  onSelect,
  onUpload,
  onUploadError,
}: ProductCreationGalleryProps) {
  return (
    <Box sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
      <Stack spacing={1}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
          <Typography fontWeight={700}>گالری رسانه</Typography>
          <Button component="label" variant="outlined" size="small">
            افزودن تصویر به گالری
            <input
              hidden
              type="file"
              accept="image/*"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  await onUpload(file);
                } catch (error) {
                  onUploadError(error);
                } finally {
                  event.target.value = '';
                }
              }}
            />
          </Button>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          برای استفاده، روی تصویر کلیک کنید. تصویر انتخاب‌شده در photos_detail ثبت می‌شود و هنگام
          ثبت دیجی‌کالا ارسال خواهد شد.
        </Typography>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {loading ? (
            <Typography variant="body2">در حال بارگذاری گالری…</Typography>
          ) : (
            items.map((item) => (
              <Box
                key={String(item._id || item.id || item.originalId)}
                component="button"
                type="button"
                onClick={() => onSelect(item)}
                sx={{
                  p: 0,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                  overflow: 'hidden',
                  cursor: 'pointer',
                  bgcolor: 'transparent',
                }}
                title={item.filename || 'انتخاب تصویر'}
              >
                <Box
                  component="img"
                  src={`/api/media/${item.thumbId || item.mobileId || item.originalId}`}
                  alt={item.filename || 'تصویر گالری'}
                  sx={{ display: 'block', width: 76, height: 76, objectFit: 'cover' }}
                />
              </Box>
            ))
          )}
          {!loading && !items.length && (
            <Typography variant="body2" color="text.secondary">
              گالری تصویری ندارد.
            </Typography>
          )}
        </Stack>
      </Stack>
    </Box>
  );
}
