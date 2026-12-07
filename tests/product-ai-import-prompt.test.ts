import { describe, expect, it } from 'vitest';
import { SYSTEM_PRODUCT_PROMPT } from '@/views/admin/catalog/products/constants/product-propmt';

describe('product AI import prompt', () => {
  it('requires autonomous deterministic repair without redesigning the schema', () => {
    expect(SYSTEM_PRODUCT_PROMPT).toContain('operate autonomously');
    expect(SYSTEM_PRODUCT_PROMPT).toContain('Always call `check_errors`');
    expect(SYSTEM_PRODUCT_PROMPT).toContain(
      'Do not ask clarification questions during a marketplace import',
    );
    expect(SYSTEM_PRODUCT_PROMPT).toContain('extend only its allowed values');
    expect(SYSTEM_PRODUCT_PROMPT).toContain('keep status as `draft`');
  });
});
