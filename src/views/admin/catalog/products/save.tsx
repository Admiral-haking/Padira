'use client';
import { useProductSaveFormController } from './save.product-save-form-controller';
import { renderProductSaveForm } from './save.product-save-form-view';

import { useMemo } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { useSearchParams } from 'next/navigation';
import { Alert } from '@/components/ui/alert';

import Splash from '@/components/splash';
import {
  type ProductTypeOption,
  type CategoryOption,
  type ProductApiResponse,
  type ProductTypesApiResponse,
  type CategoriesApiResponse,
} from './product-dto-types';
import {
  ensureWeightVariantAttribute,
  normalizeProductResponse,
  normalizeProductTypeResponse,
} from './product-normalizers';
import { fetchProductData } from './product-data-api';
import type { ProductSaveFormProps } from './save-types';

function ProductSaveForm({
  defaultValues = null,
  productTypes,
  categories,
  obj,
}: ProductSaveFormProps) {
  const model = useProductSaveFormController({ defaultValues, productTypes, categories, obj });
  return renderProductSaveForm(model);
}

export default function ProductSave() {
  const searchParams = useSearchParams();
  const obj = (searchParams?.get('obj') ?? '').trim();
  const draft = (searchParams?.get('draft') ?? '').trim();
  const productId = (searchParams?.get('id') ?? '').trim();
  const hasProductId = productId.length > 0;

  const {
    data: productTypesData,
    error: productTypesError,
    isLoading: productTypesLoading,
  } = useRequestCache<ProductTypesApiResponse>(
    '/api/catalog/product-types',
    (url) => fetchProductData<ProductTypesApiResponse>(url),
    {
      revalidateOnFocus: false,
      keepPreviousData: true,
      revalidateIfStale: true,
    },
  );

  const {
    data: categoriesData,
    error: categoriesError,
    isLoading: categoriesLoading,
  } = useRequestCache<CategoriesApiResponse>(
    '/api/catalog/categories',
    (url) => fetchProductData<CategoriesApiResponse>(url),
    {
      revalidateOnFocus: false,
      keepPreviousData: true,
    },
  );

  const {
    data: productData,
    error: productError,
    isLoading: productLoading,
  } = useRequestCache<ProductApiResponse>(
    hasProductId ? `/api/catalog/products/${productId}` : null,
    (url) => fetchProductData<ProductApiResponse>(url),
    {
      revalidateOnFocus: false,
    },
  );

  const productTypes = useMemo(() => {
    if (!productTypesData?.productTypes) {
      return [] as ProductTypeOption[];
    }
    return productTypesData.productTypes
      .map((item) => normalizeProductTypeResponse(item))
      .filter((item) => item.id.length > 0);
  }, [productTypesData]);

  const categories = useMemo(() => {
    if (!categoriesData?.categories) {
      return [] as CategoryOption[];
    }
    return categoriesData.categories
      .map((category) => {
        const id =
          typeof category.id === 'string'
            ? category.id
            : typeof category._id === 'string'
              ? category._id
              : '';
        const name = typeof category.name === 'string' ? category.name : '';
        const path = typeof category.path === 'string' ? category.path : name;
        return { id, name, path } satisfies CategoryOption;
      })
      .filter((category) => category.id.length > 0);
  }, [categoriesData]);

  const defaultProduct = useMemo(() => {
    return normalizeProductResponse(productData?.product ?? null);
  }, [productData]);

  const importedObject = useMemo(() => {
    if (draft && typeof window !== 'undefined') {
      try {
        const rawDraft = window.localStorage.getItem(draft);
        if (rawDraft) return JSON.parse(rawDraft);
      } catch {
        return undefined;
      }
    }

    if (!obj) return undefined;
    try {
      return JSON.parse(obj);
    } catch {
      return undefined;
    }
  }, [draft, obj]);
  const loading = productTypesLoading || categoriesLoading || (hasProductId && productLoading);

  const errorMessage = (productTypesError || categoriesError || productError)?.message;

  if (loading) {
    return <Splash />;
  }

  if (errorMessage) {
    return (
      <Alert className="border-destructive/30 bg-destructive/5 text-destructive">
        {errorMessage}
      </Alert>
    );
  }

  if (productTypes.length === 0) {
    return (
      <Alert className="border-warning/30 bg-warning/5 text-warning-foreground">
        برای ایجاد محصول نیاز است ابتدا نوع محصول تعریف کنید.
      </Alert>
    );
  }

  return (
    <ProductSaveForm
      defaultValues={defaultProduct}
      productTypes={productTypes}
      categories={categories}
      obj={importedObject}
    />
  );
}
