import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { SLIDE_PLACEMENTS, showsOnDesktop, showsOnMobile } from '../src/content/slide-placements';
import { slideCreateSchema } from '../src/content/validation/slideSchema';

const root = process.cwd();

describe('storefront slide system', () => {
  it('keeps device targeting strict', () => {
    expect(showsOnDesktop('desktop')).toBe(true);
    expect(showsOnDesktop('both')).toBe(true);
    expect(showsOnDesktop('mobile')).toBe(false);
    expect(showsOnMobile('mobile')).toBe(true);
    expect(showsOnMobile('both')).toBe(true);
    expect(showsOnMobile('desktop')).toBe(false);
  });

  it('keeps every banner contract internally consistent', () => {
    for (const placement of Object.values(SLIDE_PLACEMENTS)) {
      expect(placement.desktopSize[0] / placement.desktopSize[1]).toBeCloseTo(
        placement.desktopRatio,
      );
      expect(placement.mobileSize[0] / placement.mobileSize[1]).toBeCloseTo(placement.mobileRatio);
      expect(placement.maxUploadMB).toBe(50);
      expect(placement.objectFit).toBe('contain');
      expect(placement.minDesktopSize[0]).toBeLessThanOrEqual(placement.desktopSize[0]);
      expect(placement.minMobileSize[0]).toBeLessThanOrEqual(placement.mobileSize[0]);
    }
  });

  it('requires the artwork needed by each device mode', () => {
    const id = '507f1f77bcf86cd799439011';
    expect(
      slideCreateSchema.safeParse({
        placement: 'home-hero',
        device: 'mobile',
        mediaMobileId: id,
        href: '/store',
      }).success,
    ).toBe(true);
    expect(
      slideCreateSchema.safeParse({
        placement: 'home-hero',
        device: 'both',
        mediaDesktopId: id,
        href: '/store',
      }).success,
    ).toBe(false);
  });

  it('rotates the middle banner and recovers from failed artwork', async () => {
    const banner = await readFile(
      path.join(root, 'src/views/home/components/configurable-banner.tsx'),
      'utf8',
    );
    expect(banner).toContain('usableDesktopSlides');
    expect(banner).toContain('usableMobileSlides');
    expect(banner).toContain("document.visibilityState === 'visible'");
    expect(banner).toContain('failedSlideIds');
    expect(banner).toContain('aria-current={index === mobileIndex}');
    expect(banner).toContain('اسلاید قبلی');
    expect(banner).toContain('ادامهٔ پخش خودکار');
    expect(banner).toContain('prefers-reduced-motion: reduce');
  });

  it('keeps aspect guidance from rejecting otherwise valid banner files', async () => {
    const uploader = await readFile(
      path.join(root, 'src/components/hook-form/rhf-upload-image.rhfupload-image-view.tsx'),
      'utf8',
    );
    expect(uploader).toContain('Aspect ratio is a placement hint, not a file-validity rule');
    expect(uploader).not.toContain('نسبت تصویر مناسب این جایگاه نیست');
    expect(uploader).toContain("previewAspectRatio ? String(previewAspectRatio) : '1 / 1'");
    expect(uploader).toContain('imageDetails.get(id)!.width');
  });

  it('does not duplicate a single desktop slide into the square side rail', async () => {
    const hero = await readFile(
      path.join(root, 'src/views/home/components/hero-slider.client.tsx'),
      'utf8',
    );
    expect(hero).toContain('const hasSideRail = desktopSlides.length > 1;');
    expect(hero).toContain(
      '{hasSideRail ? <HeroCarousel slides={sideSlides} variant="side" /> : null}',
    );
  });

  it('keeps shell offsets and promo artwork failure recovery aligned', async () => {
    const [layout, promo] = await Promise.all([
      readFile(path.join(root, 'src/layout/index.tsx'), 'utf8'),
      readFile(path.join(root, 'src/layout/components/top-promo-sticker.tsx'), 'utf8'),
    ]);
    expect(layout).toContain("'--top-promo-height': { xs: '32px', lg: '40px' }");
    expect(promo).toContain('failedImages');
    expect(promo).toContain("document.visibilityState === 'visible'");
  });

  it('protects the admin slide inventory and returns readable validation errors', async () => {
    const [collectionRoute, itemRoute] = await Promise.all([
      readFile(path.join(root, 'src/app/api/slides/route.ts'), 'utf8'),
      readFile(path.join(root, 'src/app/api/slides/[id]/route.ts'), 'utf8'),
    ]);
    expect(collectionRoute).toContain('export async function GET(request: NextRequest)');
    expect(collectionRoute).toContain("await requirePermission(request, 'catalog:publish')");
    expect(collectionRoute).toContain("error.issues[0]?.message ?? 'اطلاعات اسلاید معتبر نیست'");
    expect(itemRoute).toContain("error.issues[0]?.message ?? 'اطلاعات اسلاید معتبر نیست'");
  });
});
