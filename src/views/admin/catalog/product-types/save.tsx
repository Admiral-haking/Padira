'use client';
import { useProductTypeSaveFormController } from './save.product-type-save-form-controller';
import { renderProductTypeSaveForm } from './save.product-type-save-form-view';

import React, { JSX, useEffect, useMemo, useState } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  Grid,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import { Form, Field } from '@/components/hook-form';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { useRouter, useSearchParams } from 'next/navigation';
import type { AttributeKind, ColorFamily } from '@/business/model-access/catalog/ProductType';
import AIProductTypeChatDialog from './components/llm-text';
import Orderly from '@/components/orderly';
import ColorValuesEditor from './components/ColorValuesEditor';
import {
  ATTRIBUTE_KIND_VALUES,
  ATTRIBUTE_KIND_LABEL,
  fetcher,
  productTypeSchema,
  normalizeProductTypeResponse,
  buildDefaultValues,
  createEmptyAttribute,
  type ProductTypeFormValues,
  type ProductTypeDTO,
  type ProductTypeApiResponse,
} from './product-type-helpers';

export interface ProductTypeSaveFormProps {
  defaultValues?: ProductTypeDTO | null;
  productTypesData: any;
}

function ProductTypeSaveForm({
  defaultValues = null,
  productTypesData,
}: ProductTypeSaveFormProps): JSX.Element {
  const model = useProductTypeSaveFormController({ defaultValues, productTypesData });
  return renderProductTypeSaveForm(model);
}

export default function ProductTypeSaveView(): JSX.Element {
  const searchParams = useSearchParams();
  const id = (searchParams?.get('id') ?? '').trim();
  const hasId = id.length > 0;

  const { data, error, isLoading } = useRequestCache<ProductTypeApiResponse>(
    hasId ? `/api/catalog/product-types/${id}` : null,
    (url) => fetcher<ProductTypeApiResponse>(url),
    {
      revalidateOnFocus: false,
    },
  );

  const { data: productTypesData, isLoading: productTypesLoading } = useRequestCache<any>(
    '/api/catalog/product-types',
    (url) => fetcher<any>(url),
    {
      revalidateOnFocus: false,
      keepPreviousData: true,
      revalidateIfStale: true,
    },
  );

  const defaultValues = useMemo(
    () => normalizeProductTypeResponse(data?.productType ?? null),
    [data],
  );

  if (isLoading && hasId && !data) {
    return (
      <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }
  if (productTypesLoading) {
    return (
      <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ py: 4 }}>
        <Alert severity="error">{error.message}</Alert>
      </Box>
    );
  }

  return <ProductTypeSaveForm defaultValues={defaultValues} productTypesData={productTypesData} />;
}
