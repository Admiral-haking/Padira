import { describe, expect, it } from 'vitest';

const read = (file: string) => import('node:fs/promises').then((fs) => fs.readFile(file, 'utf8'));

describe('Padira purchase surfaces', () => {
  it('uses shadcn primitives for the primary product purchase flow', async () => {
    const [buyBox, price, quantity, attributes, colorAttributes, mobileBar] = await Promise.all([
      read('src/views/product/components/ProductBuyBox.tsx'),
      read('src/views/product/components/ProductBuyBoxPrice.tsx'),
      read('src/views/product/components/ProductQuantityStepper.tsx'),
      read('src/views/product/components/AttributeControl.tsx'),
      read('src/views/product/components/ColorAttributeControl.tsx'),
      read('src/views/product/components/MobilePurchaseBar.tsx'),
    ]);

    expect(buyBox).toContain("from '@/components/ui/button'");
    expect(buyBox).toContain("from '@/components/ui/card'");
    expect(price).toContain("from '@/components/ui/badge'");
    expect(quantity).toContain("from '@/components/ui/button'");
    expect(quantity).toContain("from '@/components/ui/input'");
    expect(attributes).toContain("from '@/components/ui/button'");
    expect(colorAttributes).toContain("from '@/components/ui/button'");
    expect(mobileBar).toContain("from '@/components/ui/button'");
  });

  it('keeps the confectionery cart empty state on the same button contract', async () => {
    const emptyState = await read('src/components/cart/CartEmptyState.tsx');

    expect(emptyState).toContain("from '@/components/ui/button'");
    expect(emptyState).toContain('مشاهده محصولات');
    expect(emptyState).toContain('href="/store"');
  });

  it('uses shadcn buttons for the product section navigation', async () => {
    const sectionNav = await read('src/views/product/components/ProductSectionNav.tsx');

    expect(sectionNav).toContain("from '@/components/ui/button'");
    expect(sectionNav).toContain('asChild');
    expect(sectionNav).toContain("aria-current={isActive ? 'true' : undefined}");
  });

  it('uses shadcn form primitives for the public OTP page without changing its controller', async () => {
    const [authView, dialog] = await Promise.all([
      read('src/app/(public)/auth/AuthPageClient.auth-page-client-view.tsx'),
      read('src/auth/login-dialog-content.tsx'),
    ]);

    expect(authView).toContain("from '@/components/ui/alert'");
    expect(authView).toContain("from '@/components/ui/button'");
    expect(authView).toContain("from '@/components/ui/card'");
    expect(authView).toContain("from '@/components/ui/input'");
    expect(authView).toContain("from '@/components/ui/label'");
    expect(authView).toContain('useAuthPageClientController');
    expect(authView).toContain('handlePhoneSubmit');
    expect(dialog).toContain("from '@/components/ui/alert'");
    expect(dialog).toContain("from '@/components/ui/button'");
    expect(dialog).toContain("from '@/components/ui/input'");
    expect(dialog).toContain("from '@/components/ui/label'");
    expect(dialog).toContain('useSmsOtpAutofill');
  });
});
