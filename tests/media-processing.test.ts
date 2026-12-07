import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { SLIDE_PLACEMENTS } from '@/content/slide-placements';
import { validateImageContentType } from '@/services/media/media-processing';

async function makeImage(width: number, height: number, format: 'jpeg' | 'png') {
  return sharp({
    create: { width, height, channels: 3, background: { r: 220, g: 220, b: 220 } },
  })
    [format]()
    .toBuffer();
}

describe('banner media processing contracts', () => {
  it.each([
    ['home-hero desktop', SLIDE_PLACEMENTS['home-hero'].desktopSize],
    ['home-hero mobile', SLIDE_PLACEMENTS['home-hero'].mobileSize],
    ['top-promo desktop', SLIDE_PLACEMENTS['top-promo'].desktopSize],
    ['top-promo mobile', SLIDE_PLACEMENTS['top-promo'].mobileSize],
    ['home-banner desktop', SLIDE_PLACEMENTS['home-banner'].desktopSize],
    ['home-banner mobile', SLIDE_PLACEMENTS['home-banner'].mobileSize],
  ])('keeps the requested dimensions for %s', async (_label, [width, height]) => {
    const buffer = await makeImage(width, height, 'jpeg');
    const metadata = await sharp(buffer).metadata();
    expect(metadata.width).toBe(width);
    expect(metadata.height).toBe(height);
    await expect(validateImageContentType(buffer, 'image/jpeg')).resolves.toMatchObject({
      format: 'jpeg',
    });
  });

  it('rejects a declared format that does not match the bytes', async () => {
    const png = await makeImage(1080, 608, 'png');
    await expect(validateImageContentType(png, 'image/jpeg')).rejects.toThrow(
      'image_content_type_mismatch',
    );
  });
});
