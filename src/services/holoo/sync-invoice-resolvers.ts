import ProductModel from '@/models/catalog/Product';
import DgkVariantModel from '@/models/digikala/variants';
import BslVariantModel from '@/models/basalaam/variants';
import SnapVariantModel from '@/models/snapp/variants';
import { logErrorLater } from '@/observability/error-log';
import { getServiceInfo, setServiceInfo } from '@/services/settings/servicesService';

import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import { createHolooCustomer, listHolooCustomers } from './customer';
import { createHolooProduct, listHolooProducts } from './product';
import { resolveSidegroupForBarcode } from './subgroup';
import {
  CHANNEL_CUSTOMER_NAMES,
  normalizeFa,
  toRial,
  type SalesChannel,
} from './sync-invoice-helpers';

export const VENDOR_CUSTOMER_MAP_KEY = 'config:vendor_customer_map';

/** Build the map key for a channel + optional vendor panel. */
export function vendorCustomerKey(channel: SalesChannel, vendorLabel?: string): string {
  return `${channel}:${normalizeFa(vendorLabel || '')}`;
}

/** Read the admin-defined channel/vendor → Holoo customer ErpCode map. */
export async function getVendorCustomerMap(): Promise<Record<string, string>> {
  const cfg = await getServiceInfo<Record<string, string>>(
    'holoo',
    VENDOR_CUSTOMER_MAP_KEY,
    HOLOO_CONNECTION_ID,
  );
  return cfg && typeof cfg === 'object' ? cfg : {};
}

/** Persist the full map. */
export async function setVendorCustomerMap(map: Record<string, string>): Promise<void> {
  await setServiceInfo('holoo', VENDOR_CUSTOMER_MAP_KEY, HOLOO_CONNECTION_ID, map);
}

/** The explicitly-linked customer ErpCode for this channel+vendor, if any. */
async function getVendorCustomerErpCode(
  channel: SalesChannel,
  vendorLabel?: string,
): Promise<string | null> {
  const map = await getVendorCustomerMap();
  return map[vendorCustomerKey(channel, vendorLabel)] || null;
}

/**
 * Resolve (and cache) the Holoo account for a sales channel + vendor panel.
 * An admin-defined override (see VENDOR_CUSTOMER_MAP_KEY) wins; otherwise falls
 * back to a name-based account (e.g. "مشتری دیجیکالا پادیرا شاپ"), created if absent.
 */
export async function resolveChannelCustomerErpCode(
  channel: SalesChannel,
  vendorLabel?: string,
): Promise<string> {
  const base = CHANNEL_CUSTOMER_NAMES[channel];
  const name = vendorLabel?.trim() ? `${base} ${vendorLabel.trim()}` : base;
  const target = normalizeFa(name);

  // Admin override: if this channel+vendor is explicitly linked to a Holoo
  // customer, route invoices there. Takes priority over the name-based auto
  // account so the admin can point a panel at a specific طرف‌حساب.
  const override = await getVendorCustomerErpCode(channel, vendorLabel);
  if (override) return override;

  const cacheKey = `customer:channel:${channel}:${normalizeFa(vendorLabel || '')}`;
  const cached = await getServiceInfo<{ erpcode: string }>('holoo', cacheKey, HOLOO_CONNECTION_ID);
  if (cached?.erpcode) return cached.erpcode;

  const findCustomer = (customers: Awaited<ReturnType<typeof listHolooCustomers>>) =>
    customers.find((c) => normalizeFa(String(c.Name || '')) === target) ||
    customers.find((c) => normalizeFa(String(c.Name || '')).includes(target));

  const match = findCustomer(await listHolooCustomers({}));
  let erpcode = match?.ErpCode;

  if (!erpcode) {
    try {
      const created = await createHolooCustomer({
        name,
        ispurchaser: true,
        isseller: false,
        custtype: 0,
      });
      erpcode = created.ErpCode;
    } catch (error) {
      // Two worker ticks can both miss the cache, then race to create the same
      // customer. Holoo rejects the loser with code 8 (duplicate account name).
      // Re-read and adopt the winner instead of retrying the whole invoice forever.
      const duplicate =
        (error as { holooCode?: string | number }).holooCode === 8 ||
        /نام طرف حساب تکراری|duplicate.*customer/i.test(
          error instanceof Error ? error.message : String(error),
        );
      if (!duplicate) throw error;
      erpcode = findCustomer(await listHolooCustomers({}))?.ErpCode;
      if (!erpcode) throw error;
    }
  }

  await setServiceInfo('holoo', cacheKey, HOLOO_CONNECTION_ID, { erpcode });
  return erpcode;
}

/**
 * Look up a variant's barcode (= its full accounting code) by SKU.
 * Invoice/tracker lines only carry the SKU, so we resolve the barcode here.
 */
async function barcodeForSku(sku: string): Promise<string | null> {
  const doc = await ProductModel.findOne(
    { 'variants.sku': sku },
    { 'variants.sku': 1, 'variants.barcode': 1 },
  ).lean();
  const variants =
    (doc as { variants?: Array<{ sku?: string; barcode?: string }> } | null)?.variants ?? [];
  const v = variants.find((x) => x.sku === sku);
  const barcode = String(v?.barcode ?? '').trim();
  return barcode || null;
}

/**
 * Resolve (and cache) a Holoo product ErpCode.
 *
 * The product's barcode is its accounting code ("<prefix>-<seq>"); Holoo's
 * product `Code` must equal that barcode, and the product must live under the
 * SideGroup the admin linked to that prefix. We never invent a code or pick a
 * fallback group: if the barcode is missing or its prefix is unmapped, we skip.
 *
 * Returns `{ erpcode }` on success, or `{ skip }` describing why we bailed.
 */
export async function resolveProductErpCode(
  sku: string,
  opts?: { name?: string; price?: number },
): Promise<{ erpcode: string } | { skip: 'no_barcode' | 'unmapped_prefix' }> {
  const skuKey = String(sku || '').trim();
  if (skuKey) {
    const mapped = await getServiceInfo<{ erpcode: string }>(
      'holoo',
      `product:sku:${skuKey}`,
      HOLOO_CONNECTION_ID,
    );
    if (mapped?.erpcode) return { erpcode: mapped.erpcode };
  }

  // Accounting code = the site variant's barcode.
  const barcode = await barcodeForSku(sku);
  if (!barcode) return { skip: 'no_barcode' };
  return resolveProductErpCodeByBarcode(barcode, opts);
}

/**
 * Read the canonical accounting barcode straight from the SITE catalog for a
 * given site variant ObjectId. Used as a fallback when a marketplace variant
 * row exists but its own `barcode` is empty (e.g. a Basalam variant linked to a
 * site variant before its barcode was filled, or cleared on a re-sync). The
 * tracker line carries the site variantId, so we can always recover the barcode
 * here instead of failing the whole order with `no_barcode_mapping`.
 */
async function siteBarcodeForVariantId(variantId: string): Promise<string | null> {
  const id = String(variantId || '').trim();
  if (!id) return null;
  const doc = await ProductModel.findOne(
    { 'variants._id': id },
    { 'variants._id': 1, 'variants.barcode': 1 },
  ).lean();
  const variants =
    (doc as { variants?: Array<{ _id?: unknown; barcode?: string }> } | null)?.variants ?? [];
  const v = variants.find((x) => String(x?._id ?? '') === id);
  const barcode = String(v?.barcode ?? '').trim();
  return barcode || null;
}

/** Digikala product code as it appears in a platform row: "dkp-<seller>-<product>". */
const DIGIKALA_PRODUCT_CODE = /^dkp-\d+-(\d+)$/i;

/**
 * Translate a Digikala product code into the SITE accounting barcode.
 *
 * Basalam rows imported from a Digikala listing carry that listing's `dkp-…`
 * code in their `barcode` field instead of the site's accounting barcode. Holoo
 * is keyed by the accounting barcode, so such a line resolved to a `dkp` prefix
 * that no SideGroup maps to and the whole order failed with `unmapped_prefix`.
 * The Digikala variant table already knows which site variant that product is,
 * so go through it rather than treating the code as a barcode.
 */
async function siteBarcodeForDigikalaCode(code: string): Promise<string | null> {
  const match = code.match(DIGIKALA_PRODUCT_CODE);
  if (!match) return null;
  const productId = Number(match[1]);
  if (!Number.isFinite(productId)) return null;

  const doc = await DgkVariantModel.findOne(
    { $or: [{ dgkProductId: productId }, { dgkVariantId: productId }] },
    { barcode: 1, variantId: 1 },
  ).lean();
  if (!doc) return null;

  const barcode = String((doc as { barcode?: string }).barcode ?? '').trim();
  if (barcode) return barcode;
  return siteBarcodeForVariantId(String((doc as { variantId?: unknown }).variantId ?? ''));
}

/**
 * Map a marketplace order line to the SITE accounting barcode.
 *
 * Marketplace tracker items only carry the *platform's* product id
 * (`serviceVariantId`), e.g. Digikala's `dgkVariantId`. Holoo, however, is keyed
 * by the site's accounting barcode. Each platform keeps a variant→barcode map
 * (dgkvariants / bslvariants / snpvariants), so we look the barcode up there.
 *
 * When the platform variant row is found but carries an empty barcode, we fall
 * back to the linked site variant's catalog barcode — so an order line still
 * resolves as long as it points at a real site variant. When it instead carries
 * a Digikala `dkp-…` listing code, we translate that through the Digikala
 * variant table, which is the only place the site link is recorded.
 */
export async function barcodeForMarketplaceItem(
  serviceId: string,
  serviceVariantId: string,
  vendorId?: string,
  siteVariantId?: unknown,
): Promise<string | null> {
  const sv = String(serviceVariantId || '').trim();
  if (!sv) return null;
  const vendor = String(vendorId || '').trim();
  const variantId = String(siteVariantId || '').trim();

  let barcode: string | null | undefined;
  // The site variantId linked on the matched platform row, used to recover the
  // barcode from the catalog when the platform row's own barcode is blank.
  let linkedSiteVariantId = variantId;
  if (serviceId === 'dgk') {
    const n = Number(sv);
    const or = [
      ...(Number.isFinite(n) ? [{ dgkVariantId: n }] : []),
      { barcode: sv },
      ...(variantId ? [{ variantId }] : []),
    ];
    const doc = await DgkVariantModel.findOne(
      { $or: or, ...(vendor ? { vendorId: vendor } : {}) },
      { barcode: 1, variantId: 1 },
    ).lean();
    barcode = (doc as { barcode?: string } | null)?.barcode;
    linkedSiteVariantId =
      String((doc as { variantId?: unknown } | null)?.variantId ?? '').trim() || variantId;
  } else if (serviceId === 'basalaam') {
    const n = Number(sv);
    const or = [
      ...(Number.isFinite(n) ? [{ bslVariantId: n }, { bslProductId: n, bslVariantId: null }] : []),
      { barcode: sv },
      { sku: sv },
      ...(variantId ? [{ variantId }] : []),
    ];
    const doc = await BslVariantModel.findOne(
      { $or: or, ...(vendor ? { vendorId: vendor } : {}) },
      { barcode: 1, variantId: 1 },
    ).lean();
    barcode = (doc as { barcode?: string } | null)?.barcode;
    linkedSiteVariantId =
      String((doc as { variantId?: unknown } | null)?.variantId ?? '').trim() || variantId;
  } else if (serviceId === 'snapp') {
    // serviceVariantId is now the site barcode (= snapp sku); older trackers
    // may still hold the Snapp product id. Match either so both resolve.
    const doc = await SnapVariantModel.findOne(
      {
        $or: [{ barcode: sv }, { snpProductId: sv }, ...(variantId ? [{ variantId }] : [])],
        ...(vendor ? { vendorId: vendor } : {}),
      },
      { barcode: 1, variantId: 1 },
    ).lean();
    barcode = (doc as { barcode?: string } | null)?.barcode;
    linkedSiteVariantId =
      String((doc as { variantId?: unknown } | null)?.variantId ?? '').trim() || variantId;
  }

  const trimmed = String(barcode ?? '').trim();
  if (trimmed) {
    // The row may hold a Digikala listing code rather than an accounting
    // barcode; translate when it does, otherwise take it as-is.
    return (await siteBarcodeForDigikalaCode(trimmed)) ?? trimmed;
  }

  // Platform row found but barcode blank (or no row at all): recover from the
  // catalog via the site variantId the order line/platform row carries.
  return siteBarcodeForVariantId(linkedSiteVariantId);
}

/**
 * Resolve (and cache) a Holoo product ErpCode from a site accounting barcode.
 * Shared by site invoices (barcode via SKU) and marketplace orders (barcode via
 * the platform variant map) so both route to the SAME Holoo product.
 */
export async function resolveProductErpCodeByBarcode(
  barcode: string,
  opts?: { name?: string; price?: number },
): Promise<{ erpcode: string } | { skip: 'no_barcode' | 'unmapped_prefix' }> {
  const code = String(barcode || '').trim();
  if (!code) return { skip: 'no_barcode' };

  const key = `product:barcode:${code}`;
  const cached = await getServiceInfo<{ erpcode: string }>('holoo', key, HOLOO_CONNECTION_ID);
  if (cached?.erpcode) return { erpcode: cached.erpcode };

  // The SideGroup is whatever the admin linked this prefix to.
  const sg = await resolveSidegroupForBarcode(code);
  if (!sg) return { skip: 'unmapped_prefix' };

  // Match an existing Holoo product by its accounting code (barcode).
  const matches = await listHolooProducts({ code });
  let erpcode = matches.find((p) => p.ErpCode)?.ErpCode;

  if (!erpcode && opts?.name) {
    const created = await createHolooProduct({
      name: opts.name.slice(0, 150),
      code,
      sidegrouperpcode: sg.erpcode,
      sellprice: opts.price && opts.price > 0 ? toRial(opts.price) : undefined,
    });
    erpcode = created.ErpCode;
    logErrorLater({
      level: 'info',
      category: 'system',
      source: 'holoo.sync-invoice',
      message: 'holoo_product_created_with_accounting_code',
      metadata: { code, prefix: sg.prefix, sidegroup: sg.erpcode, erpcode },
    });
  }

  if (!erpcode) return { skip: 'unmapped_prefix' };
  await setServiceInfo('holoo', key, HOLOO_CONNECTION_ID, { erpcode });
  return { erpcode };
}
