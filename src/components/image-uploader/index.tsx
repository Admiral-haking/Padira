'use client';
import { useImageUploaderController } from './index.image-uploader-controller';
import { renderImageUploader } from './index.image-uploader-view';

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

export type PreviewMap = Map<string, string>;

export type BaseImageUploaderProps = {
  label?: ReactNode;
  helperText?: ReactNode;
  errorText?: ReactNode;
  scope?: MediaScope;
  maxFiles?: number;
  disabled?: boolean;
  accept?: string;
  onUploaded?: (media: MediaUploadResult) => void;
};

export type SingleImageUploaderProps = BaseImageUploaderProps & {
  multiple?: false;
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
};

export type MultipleImageUploaderProps = BaseImageUploaderProps & {
  multiple: true;
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
};

export type ImageUploaderProps = SingleImageUploaderProps | MultipleImageUploaderProps;

export function ImageUploader(props: ImageUploaderProps) {
  const model = useImageUploaderController(props);
  return renderImageUploader(model);
}
