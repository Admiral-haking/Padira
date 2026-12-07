import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('payment gateway controls', () => {
  it('keeps SnappPay display behind the developer gateway controls', async () => {
    const root = process.cwd();
    const controller = await readFile(
      path.join(root, 'src/components/cart/CartSummary.cart-summary-controller.tsx'),
      'utf8',
    );

    expect(controller).toContain("availableGateways.includes('snapppay')");
    expect(controller).toContain('snappPayEligibility?.enabled === true');
  });

  it('exposes BajetPay only through the configured gateway list', async () => {
    const root = process.cwd();
    const controller = await readFile(
      path.join(root, 'src/components/cart/CartSummary.cart-summary-controller.tsx'),
      'utf8',
    );
    const verifyPage = await readFile(
      path.join(root, 'src/app/(public)/payments/verify/page.tsx'),
      'utf8',
    );
    const orderHelpers = await readFile(
      path.join(root, 'src/views/orders/orders-helpers.ts'),
      'utf8',
    );
    const adminOrderHelpers = await readFile(
      path.join(root, 'src/views/admin/orders/components/orders-table-helpers.ts'),
      'utf8',
    );

    expect(controller).toContain("value: 'bajetpay'");
    expect(controller).toContain('availableGateways.includes(option.value)');
    expect(verifyPage).toContain("gateway: 'bajetpay'");
    expect(verifyPage).toContain('referenceId');
    expect(orderHelpers).toContain("bajetpay: 'باجت‌پی'");
    expect(adminOrderHelpers).toContain("normalized === 'bajetpay'");
  });
});
