'use client';

import { JSX, useMemo } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { useSearchParams } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { Loader2 } from 'lucide-react';
import { useProductTypeSaveFormController } from './save.product-type-save-form-controller';
import { renderProductTypeSaveForm } from './save.product-type-save-form-view';
import {
  fetcher,
  normalizeProductTypeResponse,
  type ProductTypeApiResponse,
  type ProductTypeDTO,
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
    { revalidateOnFocus: false },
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

  if ((isLoading && hasId && !data) || productTypesLoading) {
    return (
      <Loader2
        className="mx-auto my-16 size-7 animate-spin text-primary"
        aria-label="در حال بارگذاری"
      />
    );
  }

  if (error) {
    return (
      <Alert className="border-destructive/30 bg-destructive/5 text-destructive">
        {error.message}
      </Alert>
    );
  }

  return <ProductTypeSaveForm defaultValues={defaultValues} productTypesData={productTypesData} />;
}
