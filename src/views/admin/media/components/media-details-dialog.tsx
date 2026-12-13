'use client';

import { useMemo } from 'react';
import { Copy, Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import type { MediaListItem } from '../types';

const SCOPE_LABELS: Record<string, string> = {
  gallery: 'گالری',
  attachment: 'ضمیمه',
  avatar: 'آواتار',
};

const KIND_LABELS: Record<string, string> = {
  image: 'تصویر',
  file: 'فایل',
};

interface InfoRow {
  label: string;
  value?: string;
  copyable?: boolean;
}

interface MediaDetailsDialogProps {
  open: boolean;
  item: MediaListItem | null;
  onClose: () => void;
}

function formatDateTime(input?: string): string | undefined {
  if (!input) {
    return undefined;
  }
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) {
    return undefined;
  }
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function MediaDetailsDialog({ open, item, onClose }: MediaDetailsDialogProps) {
  const previewUrl = useMemo(() => {
    if (!item) return undefined;
    if (item.kind !== 'image') return undefined;
    if (item.thumbId) return `/api/media/${item.thumbId}`;
    if (item.mobileId) return `/api/media/${item.mobileId}`;
    return `/api/media/${item.originalId}`;
  }, [item]);

  const originalUrl = item ? `/api/media/${item.originalId}` : undefined;
  const downloadUrl = originalUrl ? `${originalUrl}?download=1` : undefined;

  const infoRows: InfoRow[] = useMemo(() => {
    if (!item) {
      return [];
    }
    const rows: InfoRow[] = [
      { label: 'شناسه رسانه', value: item.id, copyable: true },
      { label: 'شناسه گروه', value: item.groupId, copyable: true },
      { label: 'نوع رسانه', value: KIND_LABELS[item.kind] ?? item.kind },
      { label: 'محدوده ذخیره‌سازی', value: SCOPE_LABELS[item.scope] ?? item.scope },
      { label: 'نوع فایل', value: item.contentType },
      { label: 'شناسه فایل اصلی', value: item.originalId, copyable: true },
    ];

    if (item.mobileId) {
      rows.push({ label: 'شناسه نسخه موبایل', value: item.mobileId, copyable: true });
    }

    if (item.thumbId) {
      rows.push({ label: 'شناسه تصویر بندانگشتی', value: item.thumbId, copyable: true });
    }

    if (item.ownerUserId) {
      rows.push({ label: 'شناسه مالک', value: item.ownerUserId, copyable: true });
    }

    rows.push({ label: 'تاریخ ایجاد', value: formatDateTime(item.createdAt) });
    rows.push({ label: 'آخرین به‌روزرسانی', value: formatDateTime(item.updatedAt) });

    if (previewUrl) {
      rows.push({ label: 'آدرس پیش‌نمایش', value: previewUrl, copyable: true });
    }

    if (originalUrl) {
      rows.push({ label: 'آدرس فایل اصلی', value: originalUrl, copyable: true });
    }

    if (downloadUrl) {
      rows.push({ label: 'لینک دانلود مستقیم', value: downloadUrl, copyable: true });
    }

    return rows;
  }, [item, previewUrl, originalUrl, downloadUrl]);

  const handleCopy = async (value?: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      toast.success('در کلیپ‌بورد کپی شد.');
    } catch (err) {
      console.error('Clipboard copy failed', err);
      toast.error('امکان کپی وجود ندارد.');
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogOverlay />
      <DialogContent
        aria-labelledby="media-details-dialog-title"
        className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"
      >
        <div className="space-y-1">
          <DialogTitle id="media-details-dialog-title">جزئیات رسانه</DialogTitle>
        </div>

        {item ? (
          <div className="space-y-5">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={item.filename}
                className="max-h-[360px] w-full rounded-lg border bg-muted/30 object-contain"
              />
            ) : (
              <div className="grid min-h-40 place-items-center rounded-lg border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                پیش‌نمایش برای این نوع رسانه در دسترس نیست.
              </div>
            )}

            <dl className="space-y-2">
              {infoRows.map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-1 items-center gap-2 rounded-lg border px-3 py-2 sm:grid-cols-[10rem_minmax(0,1fr)_2.5rem]"
                >
                  <dt className="text-sm text-muted-foreground">{row.label}</dt>
                  <dd className="break-all text-sm" dir="ltr">
                    {row.value ?? '—'}
                  </dd>
                  {row.copyable && row.value ? (
                    <Button
                      aria-label={`کپی ${row.label}`}
                      title="کپی"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => handleCopy(row.value)}
                    >
                      <Copy aria-hidden="true" className="size-4" />
                    </Button>
                  ) : (
                    <span aria-hidden="true" />
                  )}
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">
            اطلاعاتی برای نمایش وجود ندارد.
          </p>
        )}

        <Separator />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {downloadUrl ? (
            <Button asChild variant="outline">
              <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
                <Download aria-hidden="true" className="ms-2 size-4" />
                دانلود فایل
              </a>
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            بستن
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
