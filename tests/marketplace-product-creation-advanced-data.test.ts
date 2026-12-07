import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

import {
  parseAdvancedAttributes,
  parseAdvancedPhotosDetail,
} from '@/views/admin/marketplace-product-creation/ProductCreationAdvancedData';

describe('marketplace product creation advanced data editor', () => {
  it('keeps raw provider data behind an explicit advanced editor', async () => {
    const source = await readFile('src/views/admin/marketplace-product-creation/index.tsx', 'utf8');

    expect(source).toContain('ProductCreationAdvancedData');
    expect(source).not.toContain('label="JSON ویژگی‌های دسته"');
    expect(source).not.toContain('label="JSON جزئیات تصاویر"');
  });

  it('does not mutate typed data when advanced JSON is invalid', () => {
    expect(parseAdvancedAttributes('[{"id":"26","value":"مردانه"}]')).toEqual([
      { id: '26', value: 'مردانه' },
    ]);
    expect(parseAdvancedAttributes('{bad')).toBeNull();
    expect(parseAdvancedPhotosDetail('{"main_image":"image-1"}')).toEqual({
      main_image: 'image-1',
    });
    expect(parseAdvancedPhotosDetail('[]')).toBeNull();
  });
});
