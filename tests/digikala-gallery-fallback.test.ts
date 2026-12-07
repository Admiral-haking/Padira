import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import {
  extractDigikalaImageUrls,
  normalizeDigikalaImageUrl,
  uniqueDigikalaImageUrls,
} from '@/services/digikala/dgk-image-utils';
import { mergeDigikalaGalleryImageUrls } from '@/views/admin/digikala/components/variant-helpers';

describe('Digikala gallery fallback', () => {
  it('keeps every public gallery image and adds distinct variant images', () => {
    expect(
      mergeDigikalaGalleryImageUrls(
        ['https://cdn.example/product-main.jpg'],
        [
          { image_src: 'https://cdn.example/variant-black.jpg' },
          { image_src: 'https://cdn.example/variant-white.jpg' },
          { image_src: 'https://cdn.example/product-main.jpg' },
        ],
      ),
    ).toEqual([
      'https://cdn.example/product-main.jpg',
      'https://cdn.example/variant-black.jpg',
      'https://cdn.example/variant-white.jpg',
    ]);
  });

  it('removes low-resolution Digikala CDN transformations before download', () => {
    const first =
      'https://dkstatics-public.digikala.com/image.jpg?x-oss-process=image/resize,w_400';
    const second =
      'https://dkstatics-public.digikala.com/image.jpg?x-oss-process=image/resize,w_800';

    expect(normalizeDigikalaImageUrl(`${first}#gallery`)).toBe(
      'https://dkstatics-public.digikala.com/image.jpg',
    );
    expect(uniqueDigikalaImageUrls([first, second])).toEqual([
      'https://dkstatics-public.digikala.com/image.jpg',
    ]);
  });

  it('preserves non-transformation query parameters', () => {
    expect(
      normalizeDigikalaImageUrl(
        'https://dkstatics-public.digikala.com/image.jpg?token=abc&x-oss-process=image/resize,w_115',
      ),
    ).toBe('https://dkstatics-public.digikala.com/image.jpg?token=abc');
  });

  it('extracts nested product and variant galleries without an artificial count cap', () => {
    expect(
      extractDigikalaImageUrls({
        main: { url: ['https://cdn.example/main.jpg'] },
        list: [{ url: ['https://cdn.example/gallery-1.jpg'] }],
        'variant-1': {
          images: [
            'https://dkstatics-public.digikala.com/variant.jpg?x-oss-process=image/resize,w_115',
          ],
        },
      }),
    ).toEqual([
      'https://cdn.example/main.jpg',
      'https://cdn.example/gallery-1.jpg',
      'https://dkstatics-public.digikala.com/variant.jpg',
    ]);
  });

  it('does not silently restore the old eight-image upload cap', async () => {
    const route = await readFile('src/app/api/digikala/product-creation/route.ts', 'utf8');
    const uploader = await readFile('src/services/digikala/product-image-upload.ts', 'utf8');
    const importer = await readFile('scripts/import-from-digikala.js', 'utf8');
    const promptSource = await readFile('src/services/digikala/product-prompt-source.ts', 'utf8');
    expect(route).not.toContain('imageUrls.slice(0, 8)');
    expect(uploader).toContain('MAX_PRODUCT_IMAGE_BYTES = 50 * 1024 * 1024');
    expect(uploader).toContain("status: 'skipped'");
    expect(importer).toContain("bucketName: 'fs'");
    expect(importer).not.toContain("bucketName: 'media'");
    expect(promptSource).not.toContain('slice(0, 20)');
    expect(promptSource).not.toContain('slice(0, 50)');
  });
});
