'use client';
import { useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import type { RHFUploadImageProps, PreviewMap, ImageDetails } from './rhf-upload-image';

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
