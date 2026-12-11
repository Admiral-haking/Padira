'use client';
import { useMemo, useRef, useState } from 'react';
import { ImagePlus, LoaderCircle, Sparkles, Trash2, Upload } from 'lucide-react';
import { Controller, useFormContext } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { uploadMedia } from '@/media/client/uploadMedia';
import AiImageDialog from '../ai-image';
import MediaGalleryPicker from '../media-gallery-picker';

import type { useRHFUploadImageController } from './rhf-upload-image.rhfupload-image-controller';

type Model = ReturnType<typeof useRHFUploadImageController>;

export function renderRHFUploadImage(model: Model) {
  const {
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
  } = model;
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => {
        const currentIds = useMemo(() => {
          if (multiple) {
            return Array.isArray(field.value) ? (field.value as string[]) : [];
          }
          return field.value ? [field.value as string] : [];
        }, [field.value, multiple]);

        const effectiveHelper = error?.message ?? uploadError ?? helperText;
        const reachedLimit = Boolean(maxFiles) && currentIds.length >= (maxFiles ?? 0);

        const validateAspectRatio = (file: File) =>
          new Promise<{ width: number; height: number; ratio: number }>((resolve, reject) => {
            if (!expectedAspectRatio) {
              const url = URL.createObjectURL(file);
              const image = new Image();
              image.onload = () => {
                URL.revokeObjectURL(url);
                resolve({
                  width: image.naturalWidth,
                  height: image.naturalHeight,
                  ratio: image.naturalWidth / image.naturalHeight,
                });
              };
              image.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error('امکان بررسی ابعاد تصویر وجود ندارد.'));
              };
              image.src = url;
              return;
            }
            const url = URL.createObjectURL(file);
            const image = new Image();
            image.onload = () => {
              URL.revokeObjectURL(url);
              const ratio = image.naturalWidth / image.naturalHeight;
              const tolerance = aspectRatioTolerance ?? 0.04;
              const delta = Math.abs(ratio - expectedAspectRatio) / expectedAspectRatio;
              // Aspect ratio is a placement hint, not a file-validity rule. A
              // valid image with a different ratio must still be uploadable:
              // the banner renderer can contain it without distortion, while
              // the admin guidance explains the trade-off. Rejecting here used
              // to make valid artwork fail on tiny decimal differences and
              // prevented operators from choosing contain or replacing it.
              void ratio;
              void tolerance;
              void delta;
              resolve({ width: image.naturalWidth, height: image.naturalHeight, ratio });
            };
            image.onerror = () => {
              URL.revokeObjectURL(url);
              reject(new Error('امکان بررسی ابعاد تصویر وجود ندارد.'));
            };
            image.src = url;
          });

        const handleFiles = async (fileList: FileList | null) => {
          if (!fileList?.length) return;

          const files = Array.from(fileList);
          const remainingSlots = maxFiles
            ? Math.max(maxFiles - currentIds.length, 0)
            : files.length;
          const filesToUpload = maxFiles ? files.slice(0, remainingSlots) : files;
          if (filesToUpload.length === 0) {
            return;
          }

          setUploading(true);
          setUploadError(null);

          const newIds: string[] = [];
          for (const file of filesToUpload) {
            const previewUrl = URL.createObjectURL(file);
            try {
              const details = await validateAspectRatio(file);
              const media = await uploadMedia({ file, scope });
              const mediaId = media.id;
              setImageDetails((current) =>
                new Map(current).set(mediaId, { ...details, bytes: file.size }),
              );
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
            field.onChange(next);
          } else {
            field.onChange(newIds[0]);
            // remove previews for previous selection
            setPreviews((prev) => {
              const next = new Map(prev);
              currentIds.forEach((id) => {
                const url = next.get(id);
                if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
                next.delete(id);
              });
              return next;
            });
          }
        };

        const handleGallerySelect = (ids: string[]) => {
          if (!ids.length) return;
          if (multiple) {
            const merged = [...currentIds];
            for (const id of ids) {
              if (merged.includes(id)) continue;
              if (maxFiles && merged.length >= maxFiles) break;
              merged.push(id);
            }
            field.onChange(merged);
          } else {
            field.onChange(ids[0]);
          }
        };

        const removeId = (id: string) => {
          if (multiple) {
            const next = currentIds.filter((item) => item !== id);
            field.onChange(next);
          } else {
            field.onChange(null);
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
          setImageDetails((current) => {
            const next = new Map(current);
            next.delete(id);
            return next;
          });
        };

        return (
          <div className="space-y-3">
            {label ? (
              <p className={cn('text-sm font-semibold', error && 'text-destructive')}>{label}</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10"
                disabled={disabled || uploading || reachedLimit}
                onClick={() => inputRef.current?.click()}
              >
                <Upload aria-hidden="true" /> {multiple ? 'افزودن تصویر' : 'بارگذاری تصویر'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-10"
                disabled={disabled || uploading || reachedLimit}
                onClick={() => setGalleryOpen(true)}
              >
                <ImagePlus aria-hidden="true" /> انتخاب از گالری
              </Button>
              <Button
                type="button"
                size="sm"
                className="min-h-10"
                disabled={disabled || uploading || reachedLimit}
                onClick={() => setLlm(true)}
              >
                <Sparkles aria-hidden="true" /> ساخت تصویر با هوش مصنوعی
              </Button>
              {uploading ? (
                <LoaderCircle
                  className="size-5 animate-spin text-muted-foreground"
                  aria-label="در حال بارگذاری"
                />
              ) : null}
            </div>

            {currentIds.length ? (
              <div className="flex flex-wrap gap-3">
                {currentIds.map((id) => {
                  const previewUrl = previews.get(id);
                  const details = imageDetails.get(id);
                  return (
                    <div key={id} className="w-36 space-y-1.5">
                      <div
                        className="flex w-full items-center justify-center overflow-hidden rounded-lg border bg-muted/30 p-1"
                        style={{
                          aspectRatio: previewAspectRatio ? String(previewAspectRatio) : '1 / 1',
                        }}
                      >
                        <img
                          src={previewUrl ?? `/api/media/${id}?type=original&w=240`}
                          alt="پیش‌نمایش تصویر بارگذاری‌شده"
                          className="size-full object-contain"
                        />
                      </div>
                      {details ? (
                        <p className="text-center text-[11px] text-muted-foreground" dir="ltr">
                          {details.width}×{details.height} · {details.ratio.toFixed(2)}:1
                          {details.bytes
                            ? ` · ${(details.bytes / (1024 * 1024)).toFixed(2)} MB`
                            : ''}
                        </p>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-9 w-full text-destructive"
                        onClick={() => removeId(id)}
                        disabled={disabled || uploading}
                      >
                        <Trash2 aria-hidden="true" /> حذف تصویر
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {effectiveHelper || error ? (
              <p
                className={cn(
                  'text-xs leading-relaxed',
                  error || uploadError ? 'text-destructive' : 'text-muted-foreground',
                )}
                role={error || uploadError ? 'alert' : undefined}
              >
                {effectiveHelper}
              </p>
            ) : null}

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
            <AiImageDialog onClose={() => setLlm(false)} open={llm} onSave={handleFiles} />
            <MediaGalleryPicker
              open={galleryOpen}
              onClose={() => setGalleryOpen(false)}
              multiple={multiple}
              maxFiles={maxFiles}
              onSelect={handleGallerySelect}
            />
          </div>
        );
      }}
    />
  );
}
