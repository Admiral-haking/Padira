import { describe, expect, it } from 'vitest';

const read = (file: string) => import('node:fs/promises').then((fs) => fs.readFile(file, 'utf8'));

describe('Padira cart controls', () => {
  it('uses shared shadcn primitives for line-item quantity and state controls', async () => {
    const lineItem = await read('src/components/cart/CartLineItem.cart-line-item-view.tsx');

    expect(lineItem).toContain("from '@/components/ui/button'");
    expect(lineItem).toContain("from '@/components/ui/input'");
    expect(lineItem).toContain("from '@/components/ui/badge'");
  });

  it('uses the shared button contract for checkout progress navigation', async () => {
    const progress = await read('src/components/cart/CheckoutProgressNav.tsx');

    expect(progress).toContain("from '@/components/ui/button'");
    expect(progress).toContain("aria-current={active ? 'step' : undefined}");
    expect(progress).toContain('onSelect(index)');
  });

  it('uses shadcn input and label primitives for offer codes', async () => {
    const offerInput = await read('src/components/cart/OfferInput.tsx');

    expect(offerInput).toContain("from '@/components/ui/input'");
    expect(offerInput).toContain("from '@/components/ui/label'");
    expect(offerInput).toContain("from '@/components/ui/button'");
    expect(offerInput).toContain('id="offer-code-input"');
  });

  it('uses shadcn radio groups and alerts for shipping choices', async () => {
    const carrier = await read('src/components/cart/CarrierSelect.tsx');

    expect(carrier).toContain("from '@/components/ui/radio-group'");
    expect(carrier).toContain('<RadioGroup');
    expect(carrier).toContain("from '@/components/ui/alert'");
    expect(carrier).toContain("from '@/components/ui/badge'");
  });
});
