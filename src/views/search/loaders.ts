import { axiosRequest } from '@/utils/axios-request';
export type SearchEntityType = 'product' | 'blogPost' | 'page' | 'category';
export type SearchScope = 'all' | SearchEntityType;
export type SearchSortOption = 'relevance' | 'cheapest' | 'expensive' | 'discount' | 'newest';

export type SiteSearchItem = {
  id: string;
  entityType: SearchEntityType;
  title: string;
  excerpt?: string;
  url: string;
  imageUrl?: string;
  score: number;
  publishedAt?: string;
  /** Product results only — already resolved to the current storefront. */
  price?: number;
  discountPercent?: number;
  inStock?: boolean;
};

export type SiteSearchResults = {
  query: string;
  total: number;
  items: SiteSearchItem[];
  facets: Record<SearchEntityType, number>;
  fallback?: {
    used: boolean;
    strategy?: 'synonym' | 'token-drop';
    suggestedQuery?: string;
  };
};

export type ProductSearchItem = {
  id: string;
  title: string;
  slug: string;
  minPrice: number | undefined;
  maxPrice: number | undefined;
  inventoryTotal: number;
  activeInStockVariantCount: number;
  images: string[];
};

export async function loadSearchResults({
  q,
  page,
  scope,
  sort = 'relevance',
}: {
  q: string;
  page: number;
  scope: SearchScope;
  sort?: SearchSortOption;
}): Promise<SiteSearchResults> {
  const params = new URLSearchParams({
    q,
    scope,
    limit: '20',
    skip: String((page - 1) * 20),
  });
  if (sort !== 'relevance') {
    params.set('sort', sort);
  }
  const res = await axiosRequest(`/api/search?${params}`, { method: 'GET' });

  if (!res.ok) throw new Error(`Search failed: ${res.status}`);

  return res.json();
}
