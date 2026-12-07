import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('marketplace product creation gallery', () => {
  it('keeps gallery transport and photo selection in a media hook', async () => {
    const page = await readFile('src/views/admin/marketplace-product-creation/index.tsx', 'utf8');
    const hook = await readFile(
      'src/views/admin/marketplace-product-creation/use-product-creation-gallery.ts',
      'utf8',
    );
    expect(page).toContain("from './use-product-creation-gallery';");
    expect(page).not.toContain("'/api/media/gallery?limit=60'");
    expect(page).not.toContain("'/api/media/upload'");
    expect(hook).toContain('useProductCreationGallery');
    expect(hook).toContain('selectGalleryImage');
  });
});
