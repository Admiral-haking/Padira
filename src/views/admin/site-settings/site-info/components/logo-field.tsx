'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react';
import { Controller, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { uploadMedia } from '@/media/client/uploadMedia';
import type { AvatarVariantIds } from '@/types';
import type { SiteInfoFormValues } from '../site-info-form';

interface LogoFieldProps {
  disabled?: boolean;
}

export default function LogoField({ disabled }: LogoFieldProps) {
  const { control } = useFormContext<SiteInfoFormValues>();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const handleSelectFile = () => {
    if (disabled || uploading) return;
    inputRef.current?.click();
  };

  const removeLogo = (onChange: (value: AvatarVariantIds | null) => void) => {
    setUploadError(null);
    setLocalPreview(null);
    onChange(null);
  };

  return (
    <Controller
      control={control}
      name="logo"
      render={({ field, fieldState: { error } }) => {
        const value = field.value as AvatarVariantIds | null;

        const previewUrl = useMemo(() => {
          if (localPreview) return localPreview;
          if (value?.thumbId) return `/api/media/${value.thumbId}`;
          if (value?.originalId) return `/api/media/${value.originalId}`;
          return null;
        }, [localPreview, value?.originalId, value?.thumbId]);

        const effectiveError = error?.message ?? uploadError;

        const handleFiles = async (fileList: FileList | null) => {
          const file = fileList?.item(0);
          if (!file) return;

          const localUrl = URL.createObjectURL(file);
          setLocalPreview(localUrl);
          setUploadError(null);
          setUploading(true);
          try {
            const media = await uploadMedia({ file, scope: 'attachment' });
            const nextValue: AvatarVariantIds = {
              originalId: media.originalId,
              mobileId: media.mobileId ?? media.originalId,
              thumbId: media.thumbId ?? media.originalId,
              groupId: media.groupId,
            };
            field.onChange(nextValue);
            setLocalPreview(null);
          } catch (err) {
            setUploadError(err instanceof Error ? err.message : 'آپلود ناموفق بود');
            setLocalPreview(null);
          } finally {
            URL.revokeObjectURL(localUrl);
            setUploading(false);
          }
        };

        return (
          <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
            <div className="flex size-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted/30 p-2 sm:size-36">
              {previewUrl ? (
                <img src={previewUrl} alt="لوگوی پادیرا" className="size-full object-contain" />
              ) : (
                <p className="px-2 text-center text-xs text-muted-foreground">
                  هنوز لوگویی انتخاب نشده است
                </p>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h2 className="text-base font-bold">لوگوی پادیرا</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  تصویر شفاف با عرض حداقل ۳۲۰ پیکسل برای نمایش بهتر پیشنهاد می‌شود.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={handleSelectFile} disabled={disabled || uploading}>
                  {uploading ? (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                  ) : (
                    <ImagePlus aria-hidden="true" />
                  )}
                  {uploading ? 'در حال بارگذاری…' : 'انتخاب لوگو'}
                </Button>
                {value ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => removeLogo(field.onChange)}
                    disabled={disabled || uploading}
                  >
                    <Trash2 aria-hidden="true" /> حذف لوگو
                  </Button>
                ) : null}
              </div>
              {effectiveError ? (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {effectiveError}
                </p>
              ) : null}
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              hidden
              disabled={disabled || uploading}
              onChange={(event) => {
                void handleFiles(event.target.files);
                event.target.value = '';
              }}
            />
          </Card>
        );
      }}
    />
  );
}
