import { describe, expect, it } from 'vitest';

describe('cart and checkout focus', () => {
  it('keeps the cart summary dominant and reduces layout noise in checkout', async () => {
    const fs = await import('node:fs/promises');
    const cartPage = await fs.readFile(
      'src/components/cart/CartPageContent.cart-page-content-view.tsx',
      'utf8',
    );
    const cartSummary = await fs.readFile(
      'src/components/cart/CartSummary.cart-summary-view.tsx',
      'utf8',
    );
    const addressForm = await fs.readFile('src/components/cart/AddressForm.tsx', 'utf8');
    const carrierSelect = await fs.readFile('src/components/cart/CarrierSelect.tsx', 'utf8');
    const cartLineItem = await fs.readFile(
      'src/components/cart/CartLineItem.cart-line-item-view.tsx',
      'utf8',
    );
    const offerInput = await fs.readFile('src/components/cart/OfferInput.tsx', 'utf8');
    const offerStatus = await fs.readFile('src/components/cart/offer-code-status.tsx', 'utf8');
    const cartProvider = await fs.readFile('src/components/cart/CartProvider.tsx', 'utf8');
    const cartController = await fs.readFile(
      'src/components/cart/CartPageContent.cart-page-content-controller.tsx',
      'utf8',
    );
    const checkoutSteps = await fs.readFile(
      'src/components/cart/use-cart-checkout-steps.tsx',
      'utf8',
    );
    const checkoutUtils = await fs.readFile('src/components/cart/cart-checkout.utils.ts', 'utf8');
    const checkoutStepper = await fs.readFile('src/components/cart/CheckoutStepper.tsx', 'utf8');
    const checkoutProgressNav = await fs.readFile(
      'src/components/cart/CheckoutProgressNav.tsx',
      'utf8',
    );
    const summaryController = await fs.readFile(
      'src/components/cart/CartSummary.cart-summary-controller.tsx',
      'utf8',
    );

    expect(cartPage).toContain("'اقلام و تعداد را بررسی کنید.'");
    expect(cartPage).toContain("'روش پرداخت را انتخاب و سفارش را نهایی کنید.'");
    expect(cartPage).toContain('فقط تعداد و گزینه‌های ضروری را نهایی کنید.');
    expect(cartPage).toContain('top: { md: 24 }');
    expect(cartPage).toContain('borderRadius: 1.9');
    expect(cartPage).toContain('کد تخفیف');
    expect(cartPage).toContain('activeStep === 2');
    expect(cartPage).toContain('خریدهای مکمل');
    expect(cartPage).toContain('اختیاری است؛ فقط در صورت نیاز اضافه کنید.');
    expect(cartPage).toContain('width={160}');
    expect(cartPage).toContain('width: { xs: 132, sm: 156 }');
    expect(checkoutProgressNav).toContain('aria-label="مراحل ثبت سفارش"');
    expect(checkoutProgressNav).toContain("aria-current={active ? 'step' : undefined}");
    expect(checkoutProgressNav).toContain('onSelect(index)');
    expect(cartPage).toContain('{shippingSummary}');
    expect(cartPage).toContain('activeStep === 2');

    expect(cartSummary).toContain('مشاهده جزئیات سفارش');
    expect(cartSummary).toContain('aria-label="روش پرداخت"');
    expect(cartSummary).toContain('درگاه پرداخت را انتخاب کنید');
    expect(cartSummary).toContain('minHeight: 60');
    expect(cartSummary).toContain("position: 'fixed'");
    expect(cartSummary).toContain("bottom: 'calc(56px + env(safe-area-inset-bottom))'");
    expect(cartSummary).toContain('`پرداخت با ${selectedPayment.title}`');
    expect(cartSummary).toContain('پرداخت بعد از تکمیل آدرس و روش ارسال فعال می‌شود.');
    expect(summaryController).toContain('openLogin(() => startCheckout(gateway))');

    expect(addressForm).toContain('size="small"');
    expect(addressForm).toContain('برای هماهنگی ارسال');
    expect(addressForm).toContain('خیابان، پلاک و واحد را دقیق وارد کنید');

    expect(carrierSelect).toContain('aria-label="روش ارسال"');
    expect(carrierSelect).toContain('روش انتخاب‌شده برای ارسال');
    expect(carrierSelect).toContain('فقط هزینه ارسال را هنگام تحویل می‌پردازید.');
    expect(carrierSelect).toContain('minHeight: 52');

    expect(cartLineItem).toContain('width: { xs: 72, sm: 74 }');
    expect(cartLineItem).toContain('height: { xs: 72, sm: 74 }');
    expect(cartLineItem).toContain('width: { xs: 44, sm: 34 }');
    expect(cartLineItem).toContain('height: { xs: 44, sm: 34 }');
    expect(cartLineItem).toContain('width: { xs: 54, sm: 56 }');
    expect(cartLineItem).toContain('فروش وزنی');

    expect(offerInput).toContain('placeholder="مثلاً OFF10"');
    expect(offerInput).toContain('اگر کد دارید، همین‌جا وارد کنید.');
    expect(offerInput).toContain('کد فعلی روی این سفارش اعمال شده است.');
    expect(offerInput).toContain('rejectedCodeRef');
    expect(offerInput).toContain("window.localStorage.removeItem('offerX')");
    expect(offerInput).toContain("inputProps={{ dir: 'ltr', maxLength: 40 }}");

    expect(offerStatus).toContain('از مبلغ سفارش کم شد.');
    expect(offerStatus).toContain('هزینه ارسال رایگان شد.');
    expect(offerStatus).toContain('حذف کد');

    expect(cartProvider).toContain('function normalizeOfferCode');
    expect(cartProvider).toContain('trim().toUpperCase().slice(0, 40)');
    expect(cartProvider).toContain('offerCode: normalizeOfferCode(parsed.offerCode)');

    expect(checkoutSteps).toContain("const steps = ['سبد', 'ارسال', 'پرداخت']");
    expect(checkoutSteps).toContain('برای ادامه، حداقل یک کالا در سبد لازم است.');
    expect(checkoutSteps).toContain('اطلاعات آدرس را کامل کنید.');
    expect(checkoutSteps).toContain('روش ارسال را انتخاب کنید.');
    expect(checkoutStepper).toContain('بازگشت');
    expect(checkoutStepper).toContain('ادامه به ارسال');
    expect(checkoutStepper).toContain('ادامه به پرداخت');
    expect(cartController).toContain('summarizeShipping(hasTransportSelection');
    expect(checkoutUtils).toContain('هزینه ارسال هنگام تحویل پرداخت می‌شود.');
    expect(checkoutUtils).toContain('هزینه ارسال همراه سفارش پرداخت می‌شود.');

    expect(summaryController).toContain('آدرس و ارسال را کامل کنید تا مبلغ نهایی نمایش داده شود.');
    expect(summaryController).toContain('در حال بررسی ورود شما...');
    const cartActions = await fs.readFile('src/app/(public)/cart/actions.ts', 'utf8');
    expect(cartActions).toContain('آدرس و روش ارسال را انتخاب کنید.');
    expect(cartActions).toContain('اطلاعات آدرس را کامل کنید.');
    expect(cartActions).toContain('روش ارسال را انتخاب کنید.');
    expect(cartActions).toContain("lower.startsWith('offer redemption failed:')");
  });
});
