import type { ProductStatus } from '@/business/model-access/catalog/Product';

export const PRODUCTS_PAGE_SIZE = 20;

export type ProductListItem = {
  id: string;
  title: string;
  slug: string;
  status: ProductStatus;
  productTypeId: string;
  productTypeName: string;
  variantCount: number;
  activeInStockVariantCount: number;
  inactiveOrOutOfStockVariantCount: number;
  minPrice?: number;
  maxPrice?: number;
  inventoryTotal?: number;
  createdAt?: string;
  updatedAt?: string;
};

type ProductApiItem = Partial<ProductListItem> & { status?: string };

function finiteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function normalizeProduct(product: ProductApiItem): ProductListItem | null {
  const id = String(product.id ?? '').trim();
  if (!id) return null;
  const status: ProductStatus =
    product.status === 'active' || product.status === 'archived' ? product.status : 'draft';
  return {
    id,
    title:
      typeof product.title === 'string' && product.title.length > 0 ? product.title : 'بدون عنوان',
    slug: typeof product.slug === 'string' ? product.slug : '',
    status,
    productTypeId: typeof product.productTypeId === 'string' ? product.productTypeId : '',
    productTypeName: typeof product.productTypeName === 'string' ? product.productTypeName : '-',
    variantCount: finiteNumber(product.variantCount) ?? 0,
    activeInStockVariantCount: finiteNumber(product.activeInStockVariantCount) ?? 0,
    inactiveOrOutOfStockVariantCount: finiteNumber(product.inactiveOrOutOfStockVariantCount) ?? 0,
    minPrice: finiteNumber(product.minPrice),
    maxPrice: finiteNumber(product.maxPrice),
    inventoryTotal: finiteNumber(product.inventoryTotal),
    createdAt: typeof product.createdAt === 'string' ? product.createdAt : undefined,
    updatedAt: typeof product.updatedAt === 'string' ? product.updatedAt : undefined,
  };
}

export function parseProductsResponse(input: unknown): {
  products: ProductListItem[];
  total: number;
} {
  const payload =
    input && typeof input === 'object' ? (input as { products?: unknown; total?: unknown }) : {};
  const products = Array.isArray(payload.products)
    ? payload.products
        .map((product) => normalizeProduct((product ?? {}) as ProductApiItem))
        .filter((product): product is ProductListItem => product !== null)
    : [];
  const parsedTotal = Number(payload.total ?? 0);
  const total = Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : 0;
  return { products, total };
}

export function parsePageParam(value: string | null): number {
  const page = Number(value);
  return Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}

export function parseStatusParams(values: string[]): ProductStatus[] {
  return values.filter(
    (value): value is ProductStatus =>
      value === 'draft' || value === 'active' || value === 'archived',
  );
}

export function buildProductsListUrl({
  page,
  q,
  status,
  productTypeId,
}: {
  page: number;
  q: string;
  status: ProductStatus[];
  productTypeId: string;
}): string {
  const params = new URLSearchParams();
  params.set('limit', String(PRODUCTS_PAGE_SIZE));
  params.set('skip', String(Math.max(0, (page - 1) * PRODUCTS_PAGE_SIZE)));
  if (q.trim()) params.set('q', q.trim());
  if (productTypeId) params.set('productTypeId', productTypeId);
  status.forEach((value) => params.append('status', value));
  return `/api/catalog/products?${params.toString()}`;
}
