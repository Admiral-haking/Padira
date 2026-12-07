'use client';

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { toast } from 'sonner';
import { axiosRequest } from '@/utils/axios-request';
import type { ProductCreationPhotosDetail } from './product-creation-payload';

export type ProductCreationGalleryItem = {
  originalId?: string;
  kind?: string;
  [key: string]: unknown;
};
export function useProductCreationGallery(
  photosDetail: ProductCreationPhotosDetail,
  setPhotosDetail: Dispatch<SetStateAction<ProductCreationPhotosDetail>>,
  setImageUrls: Dispatch<SetStateAction<string>>,
) {
  const [galleryItems, setGalleryItems] = useState<ProductCreationGalleryItem[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setGalleryLoading(true);
    axiosRequest('/api/media/gallery?limit=60')
      .then((response) => response.json().catch(() => ({})))
      .then((data) => {
        if (active)
          setGalleryItems(
            Array.isArray(data?.items)
              ? data.items.filter((item: ProductCreationGalleryItem) => item?.kind === 'image')
              : [],
          );
      })
      .catch(() => {
        if (active) toast.error('بارگذاری گالری ناموفق بود');
      })
      .finally(() => {
        if (active) setGalleryLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectGalleryImage = useCallback(
    (item: ProductCreationGalleryItem) => {
      const id = String(item?.originalId || '').trim();
      if (!id) return;
      try {
        const current = photosDetail;
        const ids = Array.isArray(current.images)
          ? current.images
              .map((image) => String(image?.encrypted_id || image?.id || ''))
              .filter(Boolean)
          : [];
        const nextIds = Array.from(
          new Set([...(current.main_image ? [String(current.main_image)] : []), ...ids, id]),
        );
        setPhotosDetail({
          ...current,
          main_image: current.main_image || id,
          images: nextIds.map((encrypted_id) => ({ encrypted_id, active: true })),
        });
        const mediaPath = `/api/media/${encodeURIComponent(id)}?type=original`;
        const mediaUrl =
          typeof window === 'undefined'
            ? mediaPath
            : new URL(mediaPath, window.location.origin).href;
        setImageUrls((currentUrls) => {
          const urls = currentUrls
            .split(/\r?\n|,/)
            .map((value) => value.trim())
            .filter(Boolean);
          return urls.some((url) => url.includes(`/api/media/${id}`))
            ? urls.join('\n')
            : [...urls, mediaUrl].join('\n');
        });
        toast.success('تصویر از گالری به تصاویر محصول اضافه شد');
      } catch {
        toast.error('ساختار تصاویر فعلی معتبر نیست');
      }
    },
    [photosDetail, setImageUrls, setPhotosDetail],
  );

  const uploadGalleryImage = useCallback(
    async (file: File) => {
      const form = new FormData();
      form.append('file', file);
      form.append('scope', 'gallery');
      const response = await axiosRequest('/api/media/upload', { method: 'POST', body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'آپلود تصویر ناموفق بود');
      const item = data?.media as ProductCreationGalleryItem | undefined;
      if (item) {
        setGalleryItems((items) => [item, ...items]);
        selectGalleryImage(item);
      }
    },
    [selectGalleryImage],
  );

  return { galleryItems, galleryLoading, selectGalleryImage, uploadGalleryImage };
}
