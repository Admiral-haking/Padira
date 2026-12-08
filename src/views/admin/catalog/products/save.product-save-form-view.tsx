'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { mutate } from '@/hooks/use-request-cache';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ListFilter, Search, Sparkles } from 'lucide-react';
import OfferBulkDialog from '@/components/admin/products/OfferBulkDialog';
import { Form, Field } from '@/components/hook-form';
import AuditHistory from '@/components/admin/audit-history';
import AttributeFields from './components/attribute-fields';
import { ProductSaveHeader } from './components/product-save-header';
import AIProductChatDialog from './components/llm-text';
import Orderly from '@/components/orderly';
import { ProductSaveDetailsSection } from './components/product-save-details-section';
import ProductVariantsSection from './components/ProductVariantsSection';
import ProductBulkPriceSection from './components/ProductBulkPriceSection';
import type { ProductFormValues } from './save-types';
import { productSchema } from './save-schema';
import { createEmptyVariant } from './save-form-helpers';
import type { useProductSaveFormController } from './save.product-save-form-controller';
import { normalizeProductTypeUpdatePayload } from './product-normalizers';
import { AdminFormErrorSummary } from '@/components/admin/form-system';

type Model = ReturnType<typeof useProductSaveFormController>;

export function renderProductSaveForm(model: Model) {
  const {
    defaultValues,
    productTypes,
    categories,
    formError,
    setFormError,
    offerDialogOpen,
    setOfferDialogOpen,
    llmProductDialog,
    setLlmProductDialog,
    setWizard,
    price,
    setPrice,
    methods,
    handleSubmit,
    setValue,
    isSubmitting,
    variantsWatch,
    dialogVariants,
    productType,
    globalAttributes,
    variantAttributes,
    variantFields,
    append,
    remove,
    selectedBundleProductIds,
    bundleProductOptions,
    handleBulkOfferApply,
    onSubmit,
  } = model;

  return (
    <div className="mx-auto w-full max-w-6xl py-8">
      <Form methods={methods as any} onSubmit={handleSubmit(onSubmit as any)}>
        <AdminFormErrorSummary error={formError} />
        <ProductSaveHeader
          editing={Boolean(defaultValues)}
          submitting={isSubmitting}
          formError={formError}
          onResolveError={() => setLlmProductDialog(true)}
        />

        <div className="my-8 space-y-6">
          <ProductSaveDetailsSection
            productTypes={productTypes}
            categories={categories}
            bundleProductOptions={bundleProductOptions}
            selectedBundleProductIds={selectedBundleProductIds}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Orderly
              buttonProps={{
                variant: 'contained',
                children: 'SEO',
                startIcon: <Search className="size-4" />,
              }}
            >
              <div className="space-y-4">
                <FieldProxy name="seoTitle" label="عنوان سئو" />
                <FieldProxy name="seoDescription" label="توضیحات سئو" multiline minRows={3} />
                <FieldProxy
                  name="videoUrl"
                  label="لینک ویدئوی محصول (یوتیوب، آپارات یا فایل mp4)"
                  placeholder="https://..."
                />
              </div>
            </Orderly>

            {!!globalAttributes.length ? (
              <Orderly
                buttonProps={{
                  variant: 'contained',
                  children: 'ویژگی‌های عمومی',
                  startIcon: <ListFilter className="size-4" />,
                }}
              >
                <AttributeFields attributes={globalAttributes} namePrefix="attributeValues" />
              </Orderly>
            ) : null}

            <ProductVariantsSection
              productType={productType}
              variantAttributes={variantAttributes}
              variantFields={variantFields}
              variantsWatch={variantsWatch}
              append={append}
              remove={remove}
              onOpenOfferDialog={() => setOfferDialogOpen(true)}
              onOpenWizard={() => setWizard(true)}
            />

            <Button type="button" onClick={() => setLlmProductDialog(true)}>
              <Sparkles />
              هوش مصنوعی
            </Button>

            <ProductBulkPriceSection
              price={price}
              onPriceChange={setPrice}
              onApply={() => {
                variantFields.forEach((_, index) =>
                  setValue(`variants.${index}.priceAmount`, price),
                );
                toast.success('قیمت با موفقیت روی همه واریانت‌ها اعمال شد.');
              }}
            />
          </div>
        </div>

        <AIProductChatDialog
          schema={productSchema}
          createEmptyVariant={() => append(createEmptyVariant(variantAttributes))}
          categories={categories}
          productTypes={productTypes}
          title="ذخیره محصول با هوش مصنوعی"
          open={llmProductDialog}
          onClose={() => setLlmProductDialog(false)}
          onTypeUpdate={async (obj) => {
            try {
              const url = `/api/catalog/product-types/${methods.watch('productTypeId')}`;
              const response = await axiosRequest(url, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(normalizeProductTypeUpdatePayload(obj)),
              });

              if (!response.ok) {
                let message = response.statusText || 'خطا در ذخیره نوع محصول';
                const data = await safeJson<{ error?: string }>(response);
                if (data?.error) message = data.error;
                setFormError(message);
                toast.error(message);
                setLlmProductDialog(true);
                return;
              }

              toast.success('نوع محصول با موفقیت به‌روزرسانی شد.');
              await mutate('/api/catalog/product-types');
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'خطایی رخ داد');
            }
          }}
          formError={formError}
          append={append}
          remove={remove}
        />
      </Form>

      <OfferBulkDialog
        open={offerDialogOpen}
        variants={dialogVariants}
        onClose={() => setOfferDialogOpen(false)}
        onApply={handleBulkOfferApply}
      />
      {defaultValues?.id || defaultValues?._id ? (
        <AuditHistory
          entity="product"
          entityId={defaultValues.id ?? defaultValues._id}
          title="تاریخچه تغییرات محصول"
        />
      ) : null}
    </div>
  );
}

type FieldProxyProps = {
  name: keyof ProductFormValues;
  label: string;
  multiline?: boolean;
  minRows?: number;
  placeholder?: string;
};

function FieldProxy({ name, ...props }: FieldProxyProps) {
  // Kept as a tiny local adapter so the product form's existing RHF field system
  // remains the source of truth while the surrounding layout is shadcn-based.
  return <Field.Text name={name} fullWidth {...props} />;
}
