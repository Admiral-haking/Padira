'use client';

import { useMemo, useState } from 'react';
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
  type ProductDTO,
} from './product-dto-types';
import {
  ensureWeightVariantAttribute,
  normalizeProductResponse,
  normalizeProductTypeResponse,
} from './product-normalizers';
import { fetchProductData } from './product-data-api';
import { PRICE_MODEL_OPTIONS, STATUS_OPTIONS, UNIT_OPTIONS } from './save-constants';
import type {
  BulkVariant,
  ProductFormValues,
  ProductSaveFormProps,
  VariantFormValue,
} from './save-types';
import { productSchema } from './save-schema';
import { attributeDefaultValue } from './save-attribute-helpers';
import { buildProductSavePayload } from './product-save-payload-builder';
import { buildDefaultValues, createEmptyVariant } from './save-form-helpers';
import { useManualDigikalaImport } from './use-manual-digikala-import';
import { useProductFormLifecycle } from './use-product-form-lifecycle';
import { useProductPromptCopy } from './use-product-prompt-copy';
import { buildBundleProductOptions, buildOfferDialogVariants } from './product-save-derived';
import { saveProductRequest } from './product-save-api';
import { buildProductOfferFieldUpdates } from './product-offer-field-updates';
import { useAdminUnsavedChangesGuard } from '@/components/admin/form-system';

export function useProductSaveFormController({
  defaultValues = null,
  productTypes,
  categories,
  obj,
}: ProductSaveFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [offerDialogOpen, setOfferDialogOpen] = useState<boolean>(false);

  const [llmProductDialog, setLlmProductDialog] = useState(false);

  const [wizard, setWizard] = useState(false);

  const [price, setPrice] = useState(1000);
  const [digikalaPromptSource, setDigikalaPromptSource] = useState('');
  const [digikalaImportContext, setDigikalaImportContext] = useState<unknown>(null);

  const methods = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema as any),
    defaultValues: obj || buildDefaultValues(defaultValues ?? undefined, productTypes),
  });

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    clearErrors,
    formState: { isSubmitting, isDirty },
  } = methods;
  const { confirmDiscard } = useAdminUnsavedChangesGuard(isDirty);

  const productTypeId = useWatch({ control, name: 'productTypeId' });
  const selectedBundleProductIds = useWatch({
    control,
    name: 'bundleProductIds',
    defaultValue: [],
  });
  const variantsWatch = useWatch({
    control,
    name: 'variants',
    defaultValue: [] as VariantFormValue[],
  });

  const dialogVariants = useMemo(() => buildOfferDialogVariants(variantsWatch), [variantsWatch]);

  const activeProductsResponse = useRequestCache<{ products?: ProductDTO[] }>(
    '/api/catalog/products?status=active&limit=200',
    fetchProductData,
  );
  const bundleProductOptions = useMemo(() => {
    const currentId = defaultValues?.id ?? defaultValues?._id;
    const products = Array.isArray(activeProductsResponse.data?.products)
      ? activeProductsResponse.data.products
      : [];

    return buildBundleProductOptions(products, currentId);
  }, [activeProductsResponse.data?.products, defaultValues?._id, defaultValues?.id]);

  const productType = useMemo(
    () => productTypes.find((item) => item.id === productTypeId),
    [productTypeId, productTypes],
  );
  const globalAttributes = useMemo(
    () => productType?.attributes.filter((attr) => !attr.variant) ?? [],
    [productType],
  );
  const variantAttributes = useMemo(
    () =>
      ensureWeightVariantAttribute(productType?.attributes.filter((attr) => attr.variant) ?? []),
    [productType],
  );
  const isEditing = Boolean(defaultValues?.id || defaultValues?._id);

  const { fields: variantFields, append, remove } = useFieldArray({ control, name: 'variants' });
  const variantFieldIds = useMemo(
    () => variantFields.map((field) => field.id).join('|'),
    [variantFields],
  );

  const handleBulkOfferApply = (updatedVariants: BulkVariant[]) => {
    buildProductOfferFieldUpdates(updatedVariants).forEach(({ field, value, shouldValidate }) => {
      setValue(field as FieldPath<ProductFormValues>, value as never, {
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate,
      });
    });

    clearErrors('variants');
    setOfferDialogOpen(false);
  };

  const { copyingProductPrompt, handleCopyProductPrompt } = useProductPromptCopy({
    source: digikalaPromptSource,
    productTypes,
    categories,
    getCurrentForm: methods.getValues,
  });

  const { manualImporting, handleManualDigikalaImport } = useManualDigikalaImport({
    source: digikalaPromptSource,
    productTypes,
    methods,
    setImportContext: setDigikalaImportContext,
  });

  const previousProductTypeIdRef = useProductFormLifecycle({
    methods,
    defaultValues,
    obj,
    productTypes,
    productTypeId,
    productType,
    globalAttributes,
    variantAttributes,
    variantFields,
    variantFieldIds,
    isEditing,
    setFormError,
  });

  async function onSubmit(values: ProductFormValues) {
    setFormError(null);
    clearErrors();

    const selectedProductType = productTypes.find((item) => item.id === values.productTypeId);
    if (!selectedProductType) {
      setFormError('نوع محصول انتخاب شده معتبر نیست.');
      return;
    }

    const { hasError, payload } = buildProductSavePayload({
      values,
      productType: selectedProductType,
      importContext: digikalaImportContext ?? obj?.dgkImport,
      onError: (field, message) => {
        setError(field as keyof ProductFormValues, { type: 'manual', message });
      },
    });

    if (hasError) {
      setFormError('لطفاً خطاهای مشخص‌شده در فرم را برطرف کنید.');
      return;
    }

    const id = defaultValues?.id ?? defaultValues?._id;

    try {
      const savedPayload = await saveProductRequest(id, payload);
      const linkage = savedPayload?.dgkImportLinkage;
      if (linkage && Number(linkage.skipped) > 0) {
        toast.warning(
          `محصول ذخیره شد، اما اتصال ${Number(linkage.skipped).toLocaleString('fa-IR')} واریانت دیجی‌کالا کامل نشد. ` +
            'جزئیات اتصال را در بخش دیجی‌کالا بررسی کنید.',
        );
      } else {
        toast.success('محصول با موفقیت ذخیره شد');
      }
      router.push('/admin/catalog/products');
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ذخیره محصول با خطا مواجه شد';
      setFormError(message);
    }
  }

  return {
    defaultValues,
    productTypes,
    categories,
    obj,
    router,
    formError,
    setFormError,
    offerDialogOpen,
    setOfferDialogOpen,
    llmProductDialog,
    setLlmProductDialog,
    wizard,
    setWizard,
    price,
    setPrice,
    digikalaPromptSource,
    setDigikalaPromptSource,
    copyingProductPrompt,
    manualImporting,
    digikalaImportContext,
    handleCopyProductPrompt,
    handleManualDigikalaImport,
    methods,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    clearErrors,
    isSubmitting,
    isDirty,
    confirmDiscard,
    productTypeId,
    previousProductTypeIdRef,
    variantsWatch,
    dialogVariants,
    productType,
    globalAttributes,
    variantAttributes,
    isEditing,
    variantFields,
    append,
    remove,
    variantFieldIds,
    selectedBundleProductIds,
    bundleProductOptions,
    handleBulkOfferApply,
    onSubmit,
  };
}
