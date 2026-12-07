import { Get } from '@/services/http/client';
import { bslApiRoutes } from '@/basalaam/constants/route';
import { bslBearerHeader } from './auth';
import {
  createBasalamSdkClient,
  isMarketplaceSdkCredentialsUnavailable,
} from '@/services/marketplace/sdk-clients';

type BasalamSdkClient = Awaited<ReturnType<typeof createBasalamSdkClient>>;

async function withBasalamSdk<T>(
  vendorId: string,
  sdkCall: (client: BasalamSdkClient) => Promise<T>,
  legacyCall: () => Promise<T>,
): Promise<T> {
  try {
    const client = await createBasalamSdkClient(vendorId);
    return await sdkCall(client);
  } catch (error) {
    // Only credential construction falls back to the legacy adapter. A real
    // provider response must remain visible to the caller and must not be
    // replayed through a second transport.
    if (isMarketplaceSdkCredentialsUnavailable(error)) return legacyCall();
    throw error;
  }
}

/**
 * Basalam Core read services (SDK docs section 5) on the v1 gateway.
 * These back product creation/editing (categories + attributes) and vendor info.
 */

export type BslCategory = {
  id: number;
  title: string;
  parent_id?: number | null;
  parent?: { id: number; title: string } | null;
};

export type BslCategoryAttribute = {
  id: number;
  title: string;
  required?: boolean;
  type?: { name: string; value: number };
  values?: { id: number; title: string; value?: string }[];
};

/** get_categories() — all categories. */
export async function bslGetCategories(vendorId: string) {
  return withBasalamSdk(
    vendorId,
    (client) => client.categories.request('read_categories_v3_categories_get'),
    async () => {
      const { headers } = await bslBearerHeader(vendorId);
      return Get<{ data?: BslCategory[] } | BslCategory[]>(bslApiRoutes.categories, headers);
    },
  );
}

/** get_category(category_id) — a single category. */
export async function bslGetCategory(vendorId: string, categoryId: number) {
  return withBasalamSdk(
    vendorId,
    (client) =>
      client.categories.request('read_category_v3_categories__category_id__get', {
        path: { category_id: categoryId },
      }),
    async () => {
      const { headers } = await bslBearerHeader(vendorId);
      return Get<BslCategory>(bslApiRoutes.category(categoryId), headers);
    },
  );
}

/** get_category_attributes(category_id, ...) — attributes for a category. */
export async function bslGetCategoryAttributes(
  vendorId: string,
  categoryId: number,
  opts?: { product_id?: number; vendor_id?: number; exclude_multi_selects?: boolean },
) {
  const { vendor_id } = await bslBearerHeader(vendorId);
  const query = {
    ...(opts?.product_id ? { product_id: opts.product_id } : {}),
    vendor_id: opts?.vendor_id ?? vendor_id,
    ...(opts?.exclude_multi_selects ? { exclude_multi_selects: true } : {}),
  };
  return withBasalamSdk(
    vendorId,
    (client) =>
      client.categories.request(
        'read_category_attribute_v3_categories__category_id__attributes_get',
        {
          path: { category_id: categoryId },
          query,
        },
      ),
    async () => {
      const { headers } = await bslBearerHeader(vendorId);
      const qs = new URLSearchParams();
      if (opts?.product_id) qs.set('product_id', String(opts.product_id));
      qs.set('vendor_id', String(opts?.vendor_id ?? vendor_id));
      if (opts?.exclude_multi_selects) qs.set('exclude_multi_selects', 'true');
      const url = bslApiRoutes.category_attributes(categoryId).concat('?', qs.toString());
      return Get<{ data?: BslCategoryAttribute[] } | BslCategoryAttribute[]>(url, headers);
    },
  );
}

/** get_vendor(vendor_id) — vendor details. Defaults to the authenticated vendor. */
export async function bslGetVendor(vendorId: string, targetVendorId?: number) {
  const { vendor_id } = await bslBearerHeader(vendorId);
  const resolvedVendorId = targetVendorId ?? vendor_id;
  return withBasalamSdk(
    vendorId,
    (client) =>
      client.vendors.request('read_vendor_v3_vendors__vendor_id__get', {
        path: { vendor_id: resolvedVendorId },
      }),
    async () => {
      const { headers } = await bslBearerHeader(vendorId);
      return Get<Record<string, unknown>>(bslApiRoutes.vendor(resolvedVendorId), headers);
    },
  );
}

/** get_product(product_id) — single product detail. */
export async function bslGetProduct(vendorId: string, productId: number) {
  return withBasalamSdk(
    vendorId,
    (client) =>
      client.products.request('read_product_v4_products__product_id__get', {
        path: { product_id: productId },
      }),
    async () => {
      const { headers } = await bslBearerHeader(vendorId);
      return Get<Record<string, unknown>>(bslApiRoutes.product(productId), headers);
    },
  );
}

/** get_working_shipping_methods(vendor_id) — active shipping methods for a vendor. */
export async function bslGetWorkingShippingMethods(vendorId: string, targetVendorId?: number) {
  const { headers, vendor_id } = await bslBearerHeader(vendorId);
  return Get<Record<string, unknown>>(
    bslApiRoutes.working_shipping_methods(targetVendorId ?? vendor_id),
    headers,
  );
}
