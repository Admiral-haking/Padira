import { describe, expect, it } from 'vitest';

import { getTorobImageLinks } from '@/services/torob/product-feed';

describe('Torob product feed images', () => {
  const baseUrl = new URL('https://padira.example.com');

  it('uses a real image from an inactive variant before falling back', () => {
    expect(
      getTorobImageLinks(
        {
          variants: [{ active: false, mediaIds: ['media-1'] }],
        },
        new Map([['media-1', 'stored-image-1.jpg']]),
        baseUrl,
      ),
    ).toEqual(['https://padira.example.com/api/torob/media/stored-image-1.jpg']);
  });

  it('always sends the absolute placeholder when no product image exists', () => {
    expect(getTorobImageLinks({ variants: [] }, new Map(), baseUrl)).toEqual([
      'https://padira.example.com/placeholder.jpg',
    ]);
  });
});
