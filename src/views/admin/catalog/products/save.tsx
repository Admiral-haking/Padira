'use client';
import { useProductSaveFormController } from './save.product-save-form-controller';
import { renderProductSaveForm } from './save.product-save-form-view';

import { useEffect, useMemo, useRef, useState } from 'react';
import useRequestCache, { mutate } from '@/hooks/use-request-cache';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  CardHeader,
  CircularProgress,
  Container,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useFieldArray, useForm, useWatch, type FieldPath } from 'react-hook-form';
import { toast } from 'sonner';
import { useRouter, useSearchParams } from 'next/navigation';

import OfferBulkDialog from '@/components/admin/products/OfferBulkDialog';
import { Form, Field } from '@/components/hook-form';
import AuditHistory from '@/components/admin/audit-history';

import AttributeFields from './components/attribute-fields';
import AIProductChatDialog from './components/llm-text';
import Splash from '@/components/splash';
import Orderly from '@/components/orderly';
import VariantFull from './components/variant-full';
import VariantWizard from './components/wizard';
import {
  type AttributeRecord,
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
import { PRICE_MODEL_OPTIONS, STATUS_OPTIONS, UNIT_OPTIONS } from './save-constants';
import type {
  BulkPrice,
  BulkVariant,
  ProductFormValues,
  ProductSaveFormProps,
  VariantFormValue,
} from './save-types';
import { productSchema } from './save-schema';
import { attributeDefaultValue } from './save-attribute-helpers';
import { buildAttributePayload } from './save-attribute-payload';
import {
  buildDefaultValues,
  createEmptyVariant,
  formatDateObjectToInput,
  parseDateInput,
  trimmedOrUndefined,
} from './save-form-helpers';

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
      <Box sx={{ py: 4 }}>
        <Alert severity="error">{errorMessage}</Alert>
      </Box>
    );
  }

  if (productTypes.length === 0) {
    return (
      <Box sx={{ py: 4 }}>
        <Alert severity="warning">برای ایجاد محصول نیاز است ابتدا نوع محصول تعریف کنید.</Alert>
      </Box>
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
