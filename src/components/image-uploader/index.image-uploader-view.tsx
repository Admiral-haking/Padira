'use client';

import { Images, ImagePlus, LoaderCircle, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import AiImageDialog from '../ai-image';
import MediaGalleryPicker from '../media-gallery-picker';
import type { useImageUploaderController } from './index.image-uploader-controller';

type Model = ReturnType<typeof useImageUploaderController>;

export function renderImageUploader(model: Model) {
  const {
    label,
    maxFiles,
    disabled,
    accept,
    uploading,
    previews,
    setLlm,
    galleryOpen,
    setGalleryOpen,
    currentIds,
    effectiveHelper,
    hasError,
    reachedLimit,
    multiple,
    inputRef,
    handleFiles,
    removeId,
    makePrimary,
    handleGallerySelect,
  } = model;

  const actionsDisabled = disabled || uploading || reachedLimit;

  return (
    <div className="space-y-3">
      {label ? (
        <div className={cn('text-sm font-medium', hasError && 'text-destructive')}>{label}</div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={actionsDisabled}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus aria-hidden="true" />
          {multiple ? 'اضافه کردن تصویر' : 'آپلود تصویر'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={actionsDisabled}
          onClick={() => setGalleryOpen(true)}
        >
          <Images aria-hidden="true" />
          انتخاب از گالری
        </Button>
        <Button size="sm" disabled={actionsDisabled} onClick={() => setLlm(true)}>
          <Sparkles aria-hidden="true" />
          ساخت تصویر با هوش مصنوعی
        </Button>
        {uploading ? (
          <LoaderCircle
            aria-label="در حال بارگذاری"
            className="size-5 animate-spin text-muted-foreground"
          />
        ) : null}
      </div>

      {currentIds.length ? (
        <div className="flex flex-wrap gap-3">
          {currentIds.map((id, index) => {
            const previewUrl = previews.get(id);
            const isPrimary = multiple && index === 0;

            return (
              <div key={id} className="flex w-24 flex-col items-center gap-1.5 sm:w-28">
                <div
                  onClick={() => makePrimary(id)}
                  role={multiple ? 'button' : undefined}
                  tabIndex={multiple ? 0 : undefined}
                  aria-label={
                    multiple ? `انتخاب تصویر ${index + 1} به عنوان تصویر اصلی` : undefined
                  }
                  aria-pressed={multiple ? isPrimary : undefined}
                  onKeyDown={(event) => {
                    if (!multiple || (event.key !== 'Enter' && event.key !== ' ')) return;
                    event.preventDefault();
                    makePrimary(id);
                  }}
                  className={cn(
                    'relative aspect-square w-full overflow-hidden rounded-lg border bg-muted/30 p-1 transition-colors',
                    isPrimary ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-border',
                    multiple && !disabled && !uploading
                      ? 'cursor-pointer hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                      : 'cursor-default',
                  )}
                >
                  {isPrimary ? (
                    <Badge className="absolute right-2 top-2 z-10 border-amber-200 bg-amber-100 text-amber-950 hover:bg-amber-100">
                      اصلی
                    </Badge>
                  ) : null}
                  <img
                    src={previewUrl ?? `/api/media/${id}`}
                    alt={`پیش‌نمایش تصویر ${index + 1}`}
                    className="size-full rounded-md object-cover"
                  />
                </div>
                <Button
                  size="sm"
                  variant={isPrimary ? 'secondary' : 'ghost'}
                  className={cn('h-7 w-full px-1 text-xs', isPrimary && 'text-amber-800')}
                  onClick={() => (isPrimary ? undefined : makePrimary(id))}
                  disabled={disabled || uploading || isPrimary || !multiple}
                >
                  {isPrimary ? 'تصویر اصلی' : 'اصلی شود'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-full px-1 text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => removeId(id)}
                  disabled={disabled || uploading}
                >
                  حذف تصویر
                </Button>
              </div>
            );
          })}
        </div>
      ) : null}

      {effectiveHelper ? (
        <p
          role={hasError ? 'alert' : undefined}
          className={cn('text-sm', hasError ? 'text-destructive' : 'text-muted-foreground')}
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
      <AiImageDialog
        onClose={() => setLlm(false)}
        open={model.llm}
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
    </div>
  );
}
