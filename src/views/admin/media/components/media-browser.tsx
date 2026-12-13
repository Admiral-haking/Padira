'use client';

import { Copy, Download, FileImage, Info, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useMediaBrowserController } from './media-browser.media-browser-controller';
import { renderMediaBrowser } from './media-browser.media-browser-view';
import type { FilterKind, FilterScope, MediaFilterState, MediaListItem } from '../types';
import type { MediaScope } from '@/types';

export const SCOPE_LABELS: Record<FilterScope, string> = {
  all: 'همه محدوده‌ها',
  gallery: 'گالری',
  attachment: 'ضمیمه',
  avatar: 'آواتار',
};

export const KIND_LABELS: Record<FilterKind, string> = {
  all: 'همه انواع',
  image: 'تصویر',
  file: 'فایل',
};

export const MEDIA_SCOPE_OPTIONS: { value: MediaScope; label: string }[] = [
  { value: 'gallery', label: 'گالری' },
  { value: 'attachment', label: 'ضمیمه' },
  { value: 'avatar', label: 'آواتار' },
];

export interface MediaBrowserProps {
  items: MediaListItem[];
  filters: MediaFilterState;
  total: number;
  page: number;
  pages: number;
  pageSize: number;
}

export function getPreviewUrl(item: MediaListItem): string | null {
  if (item.kind !== 'image') {
    return null;
  }
  if (item.thumbId) {
    return `/api/media/${item.thumbId}`;
  }
  if (item.mobileId) {
    return `/api/media/${item.mobileId}`;
  }
  return `/api/media/${item.originalId}`;
}

export function formatRelative(
  newItemsLength: number,
  total: number,
  page: number,
  pageSize: number,
): string {
  if (total === 0) {
    return 'هیچ رسانه‌ای یافت نشد.';
  }
  const start = (page - 1) * pageSize + 1;
  const end = start + newItemsLength - 1;
  return `نمایش ${start.toLocaleString('fa-IR')} تا ${end.toLocaleString('fa-IR')} از مجموع ${total.toLocaleString(
    'fa-IR',
  )} رسانه`;
}

export function MediaCard({
  item,
  onCopy,
  onDelete,
  onOpenDetails,
  deleting,
}: {
  item: MediaListItem;
  onCopy: (item: MediaListItem) => void;
  onDelete: (item: MediaListItem) => void;
  onOpenDetails: (item: MediaListItem) => void;
  deleting: boolean;
}) {
  const previewUrl = getPreviewUrl(item);
  const downloadUrl = `/api/media/${item.originalId}?download=1`;

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[10/7] overflow-hidden border-b bg-muted/40">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={item.filename}
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-muted-foreground">
            <FileImage aria-hidden="true" className="size-12 opacity-60" />
          </div>
        )}
      </div>

      <CardContent className="flex-1 space-y-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">{SCOPE_LABELS[item.scope]}</Badge>
          <Badge variant={item.kind === 'image' ? 'default' : 'outline'}>
            {KIND_LABELS[item.kind]}
          </Badge>
        </div>
        <h3 className="truncate font-semibold" title={item.filename}>
          {item.filename}
        </h3>
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>نوع فایل: {item.contentType}</p>
          <p className="truncate" dir="ltr" title={item.id}>
            شناسه: {item.id}
          </p>
        </div>
      </CardContent>

      <Separator />
      <CardFooter className="flex justify-between gap-2 p-3">
        <div className="flex items-center gap-1">
          <Button
            aria-label="جزئیات رسانه"
            title="جزئیات"
            variant="ghost"
            size="icon"
            onClick={() => onOpenDetails(item)}
          >
            <Info aria-hidden="true" className="size-4" />
          </Button>
          <Button
            aria-label="کپی لینک"
            title="کپی لینک"
            variant="ghost"
            size="icon"
            onClick={() => onCopy(item)}
          >
            <Copy aria-hidden="true" className="size-4" />
          </Button>
          <Button asChild aria-label="دانلود فایل" title="دانلود فایل" variant="ghost" size="icon">
            <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
              <Download aria-hidden="true" className="size-4" />
            </a>
          </Button>
        </div>
        <Button
          aria-label="حذف رسانه"
          title="حذف رسانه"
          variant="ghost"
          size="icon"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onDelete(item)}
          disabled={deleting}
        >
          <Trash2 aria-hidden="true" className="size-4" />
        </Button>
      </CardFooter>
    </Card>
  );
}

export default function MediaBrowser({
  items,
  filters,
  total,
  page,
  pages,
  pageSize,
}: MediaBrowserProps) {
  const model = useMediaBrowserController({ items, filters, total, page, pages, pageSize });
  return renderMediaBrowser(model);
}
