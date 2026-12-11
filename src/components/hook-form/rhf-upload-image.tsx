'use client';
import { useRHFUploadImageController } from './rhf-upload-image.rhfupload-image-controller';
import { renderRHFUploadImage } from './rhf-upload-image.rhfupload-image-view';

import type { ReactNode } from 'react';
import type { MediaScope } from '@/types';
import type { MediaUploadResult } from '@/media/client/uploadMedia';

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
