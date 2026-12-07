'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { axiosRequest } from '@/utils/axios-request';
import type { ProductCreationPlatform } from './product-creation-payload';
import type { MarketplaceCategoryTheme } from './product-creation-contract';
import type { MarketplaceCapabilitySnapshot } from '@/domain/product-creation';

export type ProductCreationVendor = { value: string; labelFa: string };
export type ProductCreationCategory = { id: string | number; path?: string; titleFa?: string };
export type ProductCreationType = { id: string | number; name?: string; title?: string };
export type ProductCreationContext = {
  source?: string;
  warnings?: string[];
  categoryTheme?: MarketplaceCategoryTheme;
  selectedCategory?: ProductCreationCategory;
  requiredAttributes?: unknown[];
  capabilities?: MarketplaceCapabilitySnapshot;
};

type ApiData = {
  vendors?: ProductCreationVendor[];
  categories?: ProductCreationCategory[];
  source?: unknown;
  warnings?: unknown[];
  selectedCategory?: ProductCreationCategory;
  requiredAttributes?: unknown[];
  categoryTheme?: MarketplaceCategoryTheme;
  productTypes?: ProductCreationType[];
  capabilities?: MarketplaceCapabilitySnapshot;
};

async function readJson(response: Response): Promise<ApiData> {
  return (await response.json().catch(() => ({}))) as ApiData;
}

export function useProductCreationDependencies(
  platform: ProductCreationPlatform,
  vendorId: string,
  categoryId: string,
) {
  const [vendors, setVendors] = useState<ProductCreationVendor[]>([]);
  const [categories, setCategories] = useState<ProductCreationCategory[]>([]);
  const [productTypes, setProductTypes] = useState<ProductCreationType[]>([]);
  const [dependencyLoading, setDependencyLoading] = useState(false);
  const [marketplaceContext, setMarketplaceContext] = useState<ProductCreationContext>({});

  useEffect(() => {
    let active = true;
    setDependencyLoading(true);
    setCategories([]);
    setMarketplaceContext({});
    const contextUrl = `/api/marketplace/product-creation-context?platform=${platform}${vendorId ? `&vendorId=${encodeURIComponent(vendorId)}` : ''}`;
    Promise.all([axiosRequest(contextUrl), axiosRequest('/api/catalog/product-types')])
      .then(async ([contextResponse, typeResponse]) => {
        const [contextData, typeData] = await Promise.all([
          readJson(contextResponse),
          readJson(typeResponse),
        ]);
        if (!active) return;
        setVendors(Array.isArray(contextData.vendors) ? contextData.vendors : []);
        setCategories(Array.isArray(contextData.categories) ? contextData.categories : []);
        const warnings = Array.isArray(contextData.warnings)
          ? contextData.warnings.filter((warning): warning is string => typeof warning === 'string')
          : [];
        setMarketplaceContext({
          source: String(contextData.source || 'marketplace'),
          warnings,
          capabilities: contextData.capabilities,
        });
        setProductTypes(Array.isArray(typeData.productTypes) ? typeData.productTypes : []);
        warnings.forEach((warning) => toast.warning(warning));
      })
      .catch(() => {
        if (!active) return;
        setMarketplaceContext({
          source: 'marketplace-unavailable',
          warnings: ['دریافت غرفه‌ها و دسته‌بندی‌ها ناموفق بود.'],
        });
        toast.error('دریافت غرفه‌ها و دسته‌بندی‌ها ناموفق بود');
      })
      .finally(() => {
        if (active) setDependencyLoading(false);
      });
    return () => {
      active = false;
    };
  }, [platform, vendorId]);

  useEffect(() => {
    let active = true;
    if (!vendorId || !categoryId) {
      setMarketplaceContext((current) => ({
        ...current,
        selectedCategory: undefined,
        requiredAttributes: [],
      }));
      return () => {
        active = false;
      };
    }
    const url = `/api/marketplace/product-creation-context?platform=${platform}&vendorId=${encodeURIComponent(vendorId)}&categoryId=${encodeURIComponent(categoryId)}`;
    axiosRequest(url)
      .then(readJson)
      .then((data) => {
        if (!active) return;
        setMarketplaceContext((current) => ({
          ...current,
          source: String(data.source || current.source || 'marketplace'),
          selectedCategory: data.selectedCategory,
          requiredAttributes: Array.isArray(data.requiredAttributes) ? data.requiredAttributes : [],
          categoryTheme: data.categoryTheme,
          capabilities: data.capabilities ?? current.capabilities,
          warnings: Array.isArray(data.warnings)
            ? data.warnings.filter((warning): warning is string => typeof warning === 'string')
            : current.warnings,
        }));
      })
      .catch(() => {
        if (active)
          setMarketplaceContext((current) => ({
            ...current,
            warnings: [...(current.warnings || []), 'ویژگی‌های دسته برای این اتصال خوانده نشد.'],
          }));
      });
    return () => {
      active = false;
    };
  }, [platform, vendorId, categoryId]);

  return { vendors, categories, productTypes, dependencyLoading, marketplaceContext };
}
