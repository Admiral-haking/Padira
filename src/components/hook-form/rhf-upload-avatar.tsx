'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { ImagePlus, LoaderCircle, Trash2, UserRound } from 'lucide-react';
import type { AvatarVariantIds } from '@/types';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { uploadMedia } from '@/media/client/uploadMedia';

interface RHFUploadAvatarProps {
  name: string;
  label?: ReactNode;
  helperText?: ReactNode;
  buttonLabel?: ReactNode;
  scope?: 'avatar';
  disabled?: boolean;
}

const DEFAULT_AVATAR_SIZE = 96;

export function RHFUploadAvatar({
  name,
  label,
  helperText,
  buttonLabel = 'انتخاب تصویر',
  scope = 'avatar',
  disabled,
}: RHFUploadAvatarProps) {
  const { control } = useFormContext();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const { field, fieldState } = useController({ name, control });
  const value = field.value as AvatarVariantIds | null | undefined;

  const previewUrl = useMemo(() => {
    if (localPreview) return localPreview;
    if (value?.thumbId) return `/api/media/${value.thumbId}`;
    if (value?.originalId) return `/api/media/${value.originalId}`;
    return undefined;
  }, [localPreview, value?.thumbId, value?.originalId]);

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const handleFiles = async (fileList: FileList | null) => {
    const file = fileList?.item(0);
    if (!file) return;

    setLocalPreview(URL.createObjectURL(file));
    setUploadError(null);
    setUploading(true);
    try {
      const media = await uploadMedia({ file, scope });
      const nextValue: AvatarVariantIds = {
        originalId: media.originalId,
        mobileId: media.mobileId ?? media.originalId,
        thumbId: media.thumbId ?? media.originalId,
        groupId: media.groupId,
      };
      field.onChange(nextValue);
      setLocalPreview(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'بارگذاری تصویر ناموفق بود.');
      setLocalPreview(null);
    } finally {
      setUploading(false);
    }
  };

  const effectiveError = fieldState.error?.message ?? uploadError;

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0">
        <Avatar
          src={previewUrl}
          alt="تصویر پروفایل"
          fallback={<UserRound size={32} aria-hidden="true" />}
          imageSizes={`${DEFAULT_AVATAR_SIZE}px`}
          className="size-24 border border-border text-muted-foreground"
        />
        {uploading ? (
          <div className="absolute inset-0 grid place-items-center rounded-full bg-foreground/40 text-background">
            <LoaderCircle size={30} className="animate-spin" aria-label="در حال بارگذاری" />
          </div>
        ) : null}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        {label ? <p className="text-sm font-semibold">{label}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => inputRef.current?.click()}
            disabled={disabled || uploading}
            className="gap-2"
          >
            <ImagePlus size={16} />
            {buttonLabel}
          </Button>
          {value || localPreview ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setLocalPreview(null);
                setUploadError(null);
                field.onChange(null);
              }}
              disabled={disabled || uploading}
              className="gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 size={16} />
              حذف تصویر
            </Button>
          ) : null}
        </div>
        {helperText || effectiveError ? (
          <p
            className={cn('text-xs text-muted-foreground', effectiveError && 'text-destructive')}
            aria-live="polite"
          >
            {effectiveError ?? helperText}
          </p>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        disabled={disabled}
        onChange={(event) => {
          void handleFiles(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
}
