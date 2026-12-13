'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LoaderCircle, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { uploadMedia } from '@/media/client/uploadMedia';
import type { MediaScope } from '@/types';

const DEFAULT_SCOPE: MediaScope = 'gallery';

interface ScopeOption {
  value: MediaScope;
  label: string;
}

interface MediaUploadDialogProps {
  open: boolean;
  onClose: () => void;
  onUploaded: (count: number) => void;
  defaultScope?: MediaScope;
  scopeOptions: ScopeOption[];
}

export default function MediaUploadDialog({
  open,
  onClose,
  onUploaded,
  defaultScope,
  scopeOptions,
}: MediaUploadDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedScope, setSelectedScope] = useState<MediaScope>(defaultScope ?? DEFAULT_SCOPE);
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) {
      setFiles([]);
      setUploading(false);
    }
  }, [open]);

  useEffect(() => {
    setSelectedScope(defaultScope ?? DEFAULT_SCOPE);
  }, [defaultScope, open]);

  const canUpload = files.length > 0 && !uploading;

  const scopeOptionsMap = useMemo(() => {
    if (scopeOptions.length > 0) {
      return scopeOptions;
    }
    return [
      { value: 'gallery', label: 'گالری' },
      { value: 'attachment', label: 'ضمیمه' },
      { value: 'avatar', label: 'آواتار' },
    ] satisfies ScopeOption[];
  }, [scopeOptions]);

  const handleSelectFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const chosen = Array.from(fileList);
    if (!chosen.length) return;
    setFiles((prev) => {
      const existingNames = new Set(prev.map((file) => file.name));
      const merged = [...prev];
      chosen.forEach((file) => {
        if (!existingNames.has(file.name)) {
          merged.push(file);
        }
      });
      return merged;
    });
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleRemoveFile = (name: string) => {
    setFiles((prev) => prev.filter((file) => file.name !== name));
  };

  const handleUpload = async () => {
    if (!files.length) {
      return;
    }

    setUploading(true);
    let successCount = 0;

    for (const file of files) {
      try {
        await uploadMedia({ file, scope: selectedScope });
        successCount += 1;
        toast.success(`«${file.name}» با موفقیت آپلود شد.`);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'آپلود فایل ناموفق بود';
        toast.error(`آپلود «${file.name}» با خطا مواجه شد: ${message}`);
      }
    }

    setUploading(false);

    if (successCount > 0) {
      onUploaded(successCount);
      setFiles([]);
      onClose();
    }
  };

  const closeIfIdle = (nextOpen: boolean) => {
    if (!nextOpen && !uploading) {
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={closeIfIdle}>
      <DialogOverlay />
      <DialogContent
        aria-labelledby="media-upload-dialog-title"
        aria-describedby="media-upload-dialog-description"
        className="sm:max-w-xl"
      >
        <div className="space-y-1">
          <DialogTitle id="media-upload-dialog-title">آپلود رسانهٔ جدید</DialogTitle>
          <DialogDescription id="media-upload-dialog-description">
            فایل‌ها را انتخاب کنید و محدودهٔ ذخیره‌سازی را تعیین کنید.
          </DialogDescription>
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="media-upload-scope">
              محدودهٔ ذخیره‌سازی
            </label>
            <Select
              value={selectedScope}
              onValueChange={(value) => setSelectedScope(value as MediaScope)}
            >
              <SelectTrigger id="media-upload-scope" disabled={uploading}>
                <SelectValue placeholder="انتخاب محدوده" />
              </SelectTrigger>
              <SelectContent>
                {scopeOptionsMap.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">انتخاب فایل‌ها</p>
            <input
              ref={inputRef}
              type="file"
              multiple
              className="sr-only"
              tabIndex={-1}
              onChange={(event) => handleSelectFiles(event.target.files)}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              <Upload aria-hidden="true" className="ms-2 size-4" />
              انتخاب فایل
            </Button>
            <p className="text-xs leading-5 text-muted-foreground">
              حداکثر حجم هر فایل ۲۰ مگابایت است. برای تصاویر، فرمت‌های JPEG، PNG، WEBP و AVIF
              پشتیبانی می‌شوند.
            </p>

            {files.length ? (
              <ul className="flex flex-wrap gap-2 pt-1">
                {files.map((file) => (
                  <li
                    key={file.name}
                    className="flex max-w-full items-center gap-1 rounded-md border bg-muted/50 py-1 ps-2 pe-1 text-xs"
                  >
                    <span className="max-w-64 truncate" title={file.name}>
                      {file.name} ({Math.ceil(file.size / 1024).toLocaleString('fa-IR')} کیلوبایت)
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-6 shrink-0"
                      aria-label={`حذف ${file.name} از فهرست`}
                      onClick={() => handleRemoveFile(file.name)}
                      disabled={uploading}
                    >
                      <X aria-hidden="true" className="size-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">هنوز فایلی انتخاب نشده است.</p>
            )}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose} disabled={uploading}>
            انصراف
          </Button>
          <Button onClick={handleUpload} disabled={!canUpload}>
            {uploading ? (
              <LoaderCircle aria-hidden="true" className="ms-2 size-4 animate-spin" />
            ) : (
              <Upload aria-hidden="true" className="ms-2 size-4" />
            )}
            {uploading ? 'در حال آپلود...' : 'شروع آپلود'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
