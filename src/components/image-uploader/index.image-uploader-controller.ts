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

export function useImageUploaderController(props: ImageUploaderProps) {
  const {
    label,
    helperText,
    errorText,
    scope = 'attachment',
    maxFiles,
    disabled,
    accept = 'image/*',
    onUploaded,
  } = props;

  const multiple = props.multiple ?? false;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isControlled = props.value !== undefined;
  const [internalValue, setInternalValue] = useState<string | string[] | null>(() => {
    if (props.defaultValue !== undefined) {
      return props.defaultValue as string | string[] | null;
    }
    return multiple ? [] : null;
  });
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<PreviewMap>(new Map());
  const [llm, setLlm] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);

  const selectedValue = isControlled ? (props.value as string | string[] | null) : internalValue;

  const currentIds = useMemo(() => {
    if (multiple) {
      if (Array.isArray(selectedValue)) {
        return selectedValue;
      }
      if (selectedValue) {
        return [selectedValue as string];
      }
      return [];
    }
    if (typeof selectedValue === 'string' && selectedValue) {
      return [selectedValue];
    }
    return [];
  }, [multiple, selectedValue]);

  const emitChange = (nextIds: string[]) => {
    if (!isControlled) {
      setInternalValue(multiple ? nextIds : (nextIds[0] ?? null));
    }

    if (multiple) {
      (props as MultipleImageUploaderProps).onChange?.(nextIds);
    } else {
      (props as SingleImageUploaderProps).onChange?.(nextIds[0] ?? null);
    }
  };

  const effectiveHelper = errorText ?? uploadError ?? helperText;
  const hasError = Boolean(errorText || uploadError);
  const reachedLimit = Boolean(maxFiles) && currentIds.length >= (maxFiles ?? 0);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList?.length) return;

    const files = Array.from(fileList);
    const remainingSlots = maxFiles ? Math.max(maxFiles - currentIds.length, 0) : files.length;
    const filesToUpload = maxFiles ? files.slice(0, remainingSlots) : files;
    if (filesToUpload.length === 0) {
      return;
    }

    setUploading(true);
    setUploadError(null);

    const previousIds = currentIds;
    const newIds: string[] = [];
    for (const file of filesToUpload) {
      const previewUrl = URL.createObjectURL(file);
      try {
        const media = await uploadMedia({ file, scope });
        const mediaId = media.id;
        newIds.push(mediaId);
        setPreviews((prev) => {
          const next = new Map(prev);
          next.set(mediaId, `/api/media/${mediaId}?type=thumb`);
          return next;
        });
        onUploaded?.(media);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Upload failed');
      } finally {
        URL.revokeObjectURL(previewUrl);
      }
    }

    setUploading(false);

    if (!newIds.length) {
      return;
    }

    if (multiple) {
      const next = [...currentIds, ...newIds];
      emitChange(next);
    } else {
      emitChange([newIds[0]]);
      setPreviews((prev) => {
        const next = new Map(prev);
        previousIds.forEach((id) => {
          const url = next.get(id);
          if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
          next.delete(id);
        });
        return next;
      });
    }
  };

  const removeId = (id: string) => {
    if (multiple) {
      const next = currentIds.filter((item) => item !== id);
      emitChange(next);
    } else {
      emitChange([]);
    }

    setPreviews((prev) => {
      const next = new Map(prev);
      const url = next.get(id);
      if (url && url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
      next.delete(id);
      return next;
    });
  };

  const makePrimary = (id: string) => {
    if (!multiple || disabled || uploading || currentIds[0] === id) return;
    emitChange([id, ...currentIds.filter((item) => item !== id)]);
  };

  // Images chosen from the existing site gallery — same id format as an upload,
  // so they slot into the form exactly like a directly-uploaded image.
  const handleGallerySelect = (ids: string[]) => {
    if (!ids.length) return;
    if (multiple) {
      const merged = [...currentIds];
      for (const id of ids) {
        if (merged.includes(id)) continue;
        if (maxFiles && merged.length >= maxFiles) break;
        merged.push(id);
      }
      emitChange(merged);
    } else {
      emitChange([ids[0]]);
    }
  };

  return {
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
  };
}
