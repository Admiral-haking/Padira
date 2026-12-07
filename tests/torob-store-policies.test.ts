import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

import {
  STORE_POLICY_ROUTES,
  TOROB_STORE_PROFILE,
  buildTorobPolicyLinks,
} from '@/content/torob-store-profile';

describe('Padira public store policy contract', () => {
  it('keeps the seller facts explicit and non-sensitive', () => {
    expect(TOROB_STORE_PROFILE.fixedShippingToman).toBe(140_000);
    expect(TOROB_STORE_PROFILE.shippingMethods).toContain('پست');
    expect(TOROB_STORE_PROFILE.sameDayDeliveryCities).toContain('مشهد');
    expect(TOROB_STORE_PROFILE.sellsHeavyOrBulkyGoods).toBe(false);
    expect(TOROB_STORE_PROFILE.paymentMethods).toContain('ترب‌پی');
  });

  it('builds stable public links for Torob and footer usage', () => {
    expect(STORE_POLICY_ROUTES).toEqual({
      payment: '/payment',
      shipping: '/shipping',
      returns: '/returns',
    });
    expect(buildTorobPolicyLinks('https://padira.example.com')).toEqual({
      payment: 'https://padira.example.com/payment',
      shipping: 'https://padira.example.com/shipping',
      returns: 'https://padira.example.com/returns',
    });
  });

  it('keeps the public pages static and exposes a square store icon', async () => {
    const pages = await Promise.all(
      ['payment', 'shipping', 'returns'].map((name) =>
        readFile(`src/app/(public)/${name}/page.tsx`, 'utf8'),
      ),
    );
    pages.forEach((page) => {
      expect(page).toContain("export const dynamic = 'force-static'");
      expect(page).toContain('export const revalidate = 300');
    });

    const iconRoute = await readFile('src/app/store-icon.png/route.ts', 'utf8');
    expect(iconRoute).toContain('const ICON_SIZE = 512');
    expect(iconRoute).toContain('resize(ICON_SIZE, ICON_SIZE');
    expect(iconRoute).toContain("'Content-Type': 'image/png'");
  });
});
