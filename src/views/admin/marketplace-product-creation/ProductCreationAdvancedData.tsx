'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type {
  ProductCreationAttributeDraft,
  ProductCreationPhotosDetail,
} from './product-creation-payload';

type Props = {
  attributes: ProductCreationAttributeDraft[];
  photosDetail: ProductCreationPhotosDetail;
  onAttributesChange: (value: ProductCreationAttributeDraft[]) => void;
  onPhotosDetailChange: (value: ProductCreationPhotosDetail) => void;
  disabled?: boolean;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

/** Parse advanced data without changing the currently valid form state on failure. */
export function parseAdvancedAttributes(value: string): ProductCreationAttributeDraft[] | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as ProductCreationAttributeDraft[]) : null;
  } catch {
    return null;
  }
}

/** Parse the provider media object while rejecting arrays and malformed JSON. */
export function parseAdvancedPhotosDetail(value: string): ProductCreationPhotosDetail | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return isObject(parsed) ? (parsed as ProductCreationPhotosDetail) : null;
  } catch {
    return null;
  }
}

export function ProductCreationAdvancedData({
  attributes,
  photosDetail,
  onAttributesChange,
  onPhotosDetailChange,
  disabled = false,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [attributesText, setAttributesText] = useState(() => JSON.stringify(attributes, null, 2));
  const [photosText, setPhotosText] = useState(() => JSON.stringify(photosDetail, null, 2));

  useEffect(() => {
    if (!editing) {
      setAttributesText(JSON.stringify(attributes, null, 2));
      setPhotosText(JSON.stringify(photosDetail, null, 2));
    }
  }, [attributes, editing, photosDetail]);

  const mediaSummary = useMemo(() => {
    const imageCount = Array.isArray(photosDetail.images) ? photosDetail.images.length : 0;
    return `${imageCount.toLocaleString('fa-IR')} تصویر جزئیات · ${photosDetail.main_image ? 'تصویر اصلی دارد' : 'تصویر اصلی ثبت نشده'}`;
  }, [photosDetail.images, photosDetail.main_image]);

  function startEditing() {
    setError('');
    setAttributesText(JSON.stringify(attributes, null, 2));
    setPhotosText(JSON.stringify(photosDetail, null, 2));
    setEditing(true);
  }

  function cancelEditing() {
    setError('');
    setEditing(false);
    setAttributesText(JSON.stringify(attributes, null, 2));
    setPhotosText(JSON.stringify(photosDetail, null, 2));
  }

  function applyChanges() {
    const nextAttributes = parseAdvancedAttributes(attributesText);
    const nextPhotos = parseAdvancedPhotosDetail(photosText);
    if (!nextAttributes || !nextPhotos) {
      setError('ساختار JSON معتبر نیست؛ هیچ‌کدام از داده‌های معتبر فرم تغییر نکردند.');
      return;
    }
    onAttributesChange(nextAttributes);
    onPhotosDetailChange(nextPhotos);
    setError('');
    setEditing(false);
  }

  return (
    <Accordion
      variant="outlined"
      disableGutters
      expanded={expanded}
      onChange={(_, value) => setExpanded(value)}
      sx={{ borderRadius: 2, '&:before': { display: 'none' } }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Stack spacing={0.25} sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" fontWeight={800}>
            تنظیمات فنی و عیب‌یابی (اختیاری)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            در حالت معمول لازم نیست این بخش را باز کنید؛ فقط هنگام دریافت خطای فنی مقصد یا با
            راهنمای پشتیبانی از payload خام استفاده کنید.
          </Typography>
        </Stack>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.5}>
          <Alert severity="info" sx={{ borderRadius: 2 }}>
            ویرایش خام فقط پس از بررسی انجام می‌شود. اگر JSON ناقص باشد، دادهٔ قبلی نگه داشته می‌شود
            و هیچ درخواست جدیدی ارسال نمی‌شود.
          </Alert>
          {!editing ? (
            <>
              <Stack direction="row" flexWrap="wrap" gap={0.75} useFlexGap>
                <Chip
                  size="small"
                  variant="outlined"
                  label={`ویژگی‌ها: ${attributes.length.toLocaleString('fa-IR')}`}
                />
                <Chip size="small" variant="outlined" label={mediaSummary} />
              </Stack>
              <Button
                variant="outlined"
                onClick={startEditing}
                disabled={disabled}
                sx={{ minHeight: 44, alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
              >
                ویرایش دادهٔ خام
              </Button>
            </>
          ) : (
            <>
              {error ? <Alert severity="error">{error}</Alert> : null}
              <TextField
                label="ویژگی‌های خام مقصد"
                value={attributesText}
                onChange={(event) => setAttributesText(event.target.value)}
                multiline
                minRows={4}
                fullWidth
                disabled={disabled}
                helperText="آرایهٔ ویژگی‌ها؛ اعتبار نهایی با validation سرور مقصد است."
                sx={{ '& textarea': { fontFamily: 'monospace', direction: 'ltr' } }}
              />
              <Divider />
              <TextField
                label="جزئیات خام تصاویر"
                value={photosText}
                onChange={(event) => setPhotosText(event.target.value)}
                multiline
                minRows={4}
                fullWidth
                disabled={disabled}
                helperText="آبجکت رسانه و تصویر اصلی؛ تصاویر قابل انتخاب در گالری بالا هستند."
                sx={{ '& textarea': { fontFamily: 'monospace', direction: 'ltr' } }}
              />
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: { xs: 'column-reverse', sm: 'row' },
                  gap: 1,
                }}
              >
                <Button variant="outlined" onClick={cancelEditing} sx={{ minHeight: 44 }}>
                  لغو ویرایش
                </Button>
                <Button
                  variant="contained"
                  onClick={applyChanges}
                  disabled={disabled}
                  sx={{ minHeight: 44 }}
                >
                  اعمال دادهٔ معتبر
                </Button>
              </Box>
            </>
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
