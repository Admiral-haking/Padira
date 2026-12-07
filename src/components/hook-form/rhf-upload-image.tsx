'use client';
import { useRHFUploadImageController } from './rhf-upload-image.rhfupload-image-controller';
import { renderRHFUploadImage } from './rhf-upload-image.rhfupload-image-view';

import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Controller, useFormContext } from 'react-hook-form';
import type { MediaScope } from '@/types';
import { uploadMedia, type MediaUploadResult } from '@/media/client/uploadMedia';
import AiImageDialog from '../ai-image';
import MediaGalleryPicker from '../media-gallery-picker';

export interface RHFUploadImageProps {
  name: string;
  label?: ReactNode;
  helperText?: ReactNode;
  scope?: MediaScope;
  multiple?: boolean;
  maxFiles?: number;
  disabled?: boolean;
  accept?: string;
  onUploaded?: (media: MediaUploadResult) => void;
  expectedAspectRatio?: number;
  aspectRatioTolerance?: number;
  previewAspectRatio?: number;
}

export type PreviewMap = Map<string, string>;
export type ImageDetails = { width: number; height: number; ratio: number; bytes?: number };

export function RHFUploadImage({
  name,
  label,
  helperText,
  scope = 'attachment',
  multiple,
  maxFiles,
  disabled,
  accept = 'image/*',
  onUploaded,
  expectedAspectRatio,
  aspectRatioTolerance,
  previewAspectRatio,
}: RHFUploadImageProps) {
  const model = useRHFUploadImageController({
    name,
    label,
    helperText,
    scope,
    multiple,
    maxFiles,
    disabled,
    accept,
    onUploaded,
    expectedAspectRatio,
    aspectRatioTolerance,
    previewAspectRatio,
  });
  return renderRHFUploadImage(model);
}
