'use client';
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
import { RHFUploadImageProps, PreviewMap, type ImageDetails } from './rhf-upload-image';

export function useRHFUploadImageController({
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
  const { control } = useFormContext();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<PreviewMap>(new Map());
  const [imageDetails, setImageDetails] = useState<Map<string, ImageDetails>>(new Map());
  const [llm, setLlm] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);

  return {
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
    control,
    inputRef,
    uploading,
    setUploading,
    uploadError,
    setUploadError,
    previews,
    setPreviews,
    imageDetails,
    setImageDetails,
    llm,
    setLlm,
    galleryOpen,
    setGalleryOpen,
  };
}
