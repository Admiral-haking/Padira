'use client';
import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import type { MediaScope } from '@/types';
import { uploadMedia, type MediaUploadResult } from '@/media/client/uploadMedia';
import AiImageDialog from '../ai-image';
import MediaGalleryPicker from '../media-gallery-picker';
import {
  PreviewMap,
  BaseImageUploaderProps,
  SingleImageUploaderProps,
  MultipleImageUploaderProps,
  ImageUploaderProps,
} from './index';

import type { useImageUploaderController } from './index.image-uploader-controller';

type Model = ReturnType<typeof useImageUploaderController>;

export function renderImageUploader(model: Model) {
  const {
    props,
    label,
    helperText,
    errorText,
    scope,
    maxFiles,
    disabled,
    accept,
    onUploaded,
    multiple,
    inputRef,
    isControlled,
    internalValue,
    setInternalValue,
    uploading,
    setUploading,
    uploadError,
    setUploadError,
    previews,
    setPreviews,
    llm,
    setLlm,
    galleryOpen,
    setGalleryOpen,
    selectedValue,
    currentIds,
    emitChange,
    effectiveHelper,
    hasError,
    reachedLimit,
    handleFiles,
    removeId,
    makePrimary,
    handleGallerySelect,
  } = model;
  return (
    <Stack gap={1.5}>
      {label && (
        <Typography variant="subtitle2" color={hasError ? 'error' : undefined}>
          {label}
        </Typography>
      )}

      <Stack direction="row" alignItems="center" gap={1}>
        <Button
          size="small"
          variant="outlined"
          disabled={disabled || uploading || reachedLimit}
          onClick={() => inputRef.current?.click()}
        >
          {multiple ? 'اضافه کردن تصویر' : 'اپلود تصویر'}
        </Button>
        <Button
          size="small"
          variant="outlined"
          color="secondary"
          disabled={disabled || uploading || reachedLimit}
          onClick={() => setGalleryOpen(true)}
        >
          انتخاب از گالری
        </Button>
        <Button
          size="small"
          variant="contained"
          disabled={disabled || uploading || reachedLimit}
          onClick={() => setLlm(true)}
        >
          ساخت تصویر با هوش مصنوعی
        </Button>
        {uploading && <CircularProgress size={24} sx={{ ml: 2, verticalAlign: 'middle' }} />}
      </Stack>

      <Stack direction="row" gap={1} flexWrap="wrap">
        {currentIds.map((id, index) => {
          const previewUrl = previews.get(id);
          const isPrimary = multiple && index === 0;
          return (
            <Stack key={id} alignItems="center" gap={0.5} sx={{ width: 100 }}>
              <Box
                onClick={() => makePrimary(id)}
                role={multiple ? 'button' : undefined}
                tabIndex={multiple ? 0 : undefined}
                onKeyDown={(event) => {
                  if (!multiple) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    makePrimary(id);
                  }
                }}
                sx={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '1 / 1',
                  borderRadius: 1,
                  border: isPrimary ? 3 : 1,
                  borderColor: isPrimary ? 'warning.main' : 'divider',
                  overflow: 'hidden',
                  bgcolor: 'background.default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  p: 0.5,
                  cursor: multiple && !disabled && !uploading ? 'pointer' : 'default',
                  boxShadow: isPrimary
                    ? '0 0 0 2px rgba(var(--mui-palette-warning-mainChannel) / 0.18)'
                    : 'none',
                  transition: 'border-color .15s ease, box-shadow .15s ease',
                  '&:hover': multiple
                    ? {
                        borderColor: isPrimary ? 'warning.main' : 'primary.main',
                      }
                    : undefined,
                }}
              >
                {isPrimary && (
                  <Chip
                    label="اصلی"
                    color="warning"
                    size="small"
                    sx={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      zIndex: 1,
                      height: 22,
                      fontWeight: 700,
                    }}
                  />
                )}
                {previewUrl ? (
                  <Box
                    component="img"
                    src={previewUrl}
                    alt="Uploaded preview"
                    sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Box
                    component="img"
                    src={`/api/media/${id}`}
                    alt="Uploaded preview"
                    sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                )}
              </Box>
              <Button
                size="small"
                variant="text"
                color={isPrimary ? 'warning' : 'secondary'}
                onClick={() => (isPrimary ? undefined : makePrimary(id))}
                disabled={disabled || uploading || isPrimary || !multiple}
              >
                {isPrimary ? 'تصویر اصلی' : 'اصلی شود'}
              </Button>
              <Button
                size="small"
                variant="text"
                color="secondary"
                onClick={() => removeId(id)}
                disabled={disabled || uploading}
              >
                حذف
              </Button>
            </Stack>
          );
        })}
      </Stack>

      {(effectiveHelper || hasError) && (
        <FormHelperText error={hasError}>{effectiveHelper}</FormHelperText>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        disabled={disabled}
        onChange={(event) => {
          void handleFiles(event.target.files);
          event.target.value = '';
        }}
      />
      <AiImageDialog
        onClose={() => setLlm(false)}
        open={llm}
        onSave={handleFiles}
        sampleMediaIds={currentIds}
      />
      <MediaGalleryPicker
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        multiple={multiple}
        maxFiles={maxFiles}
        onSelect={handleGallerySelect}
      />
    </Stack>
  );
}
