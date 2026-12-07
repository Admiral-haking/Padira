'use client';

import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { axiosRequest } from '@/utils/axios-request';
import {
  buildProductCreationPayload,
  type ProductCreationFormValues,
  type ProductCreationPlatform,
} from './product-creation-payload';
import type { ProductCreationDestination } from '@/services/marketplace/product-creation/orchestration-contract';
import {
  getProductCreationSubmitToast,
  hasVerifiedProductCreationReadback,
} from './product-creation-submit-status';
import { buildProductCreationSubmitDestinations } from './product-creation-destination';

export type ProductCreationResult = {
  error?: string;
  status?: string;
  [key: string]: unknown;
};

export function useProductCreationSubmit(
  platform: ProductCreationPlatform,
  form: ProductCreationFormValues,
  destinations: ProductCreationDestination[] = [],
  categoryTheme: 'no_color_no_size' | 'colored' | 'sized' = 'no_color_no_size',
) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ProductCreationResult | null>(null);
  const [previewPassed, setPreviewPassed] = useState(false);

  const run = useCallback(
    async (step: 'preview' | 'submit') => {
      let parsedVariants: unknown;
      let parsedAttributes: unknown;
      let parsedPhotos: unknown;
      try {
        parsedVariants = parseFormValue(form.variants);
        parsedAttributes = parseFormValue(form.attributes);
        parsedPhotos = parseFormValue(form.photosDetail);
      } catch {
        toast.error('ساختار JSON تنوع‌ها، ویژگی‌ها یا تصاویر معتبر نیست');
        return;
      }
      if (step === 'submit' && !previewPassed) {
        toast.error('ابتدا پیش‌نمایش موفق بگیرید');
        return;
      }
      setLoading(true);
      try {
        if (platform === 'snapp') {
          const message =
            'ساخت مستقیم محصول در اسنپ‌شاپ هنوز endpoint رسمی و قابل‌تأیید ندارد؛ از این صفحه فقط اتصال SKU و به‌روزرسانی کالای موجود مجاز خواهد بود.';
          setResult({ status: 'unsupported', error: message });
          setPreviewPassed(false);
          toast.warning(message);
          return;
        }
        const payload = {
          step,
          ...buildProductCreationPayload(
            form,
            platform,
            parsedVariants,
            parsedAttributes,
            parsedPhotos,
          ),
        };
        const destination = { platform, vendorId: form.vendorId, categoryId: form.categoryId };
        const submitDestinations = buildProductCreationSubmitDestinations(
          destination,
          destinations,
        );
        const payloadWithDestinations = {
          ...payload,
          categoryTheme,
          destinations: submitDestinations,
        };
        const draftResponse = await axiosRequest('/api/marketplace/product-creation/drafts', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            source: form.sourceKind || (form.sourceProductId ? 'local' : 'manual'),
            categoryTheme,
            payload: { ...payloadWithDestinations, platform },
          }),
        });
        const draftData = await draftResponse.json().catch(() => ({}));
        if (!draftResponse.ok || !draftData?.id)
          throw new Error(draftData?.error || 'ایجاد پیش‌نویس معتبر ناموفق بود');
        const validationResponse = await axiosRequest(
          `/api/marketplace/product-creation/drafts/${encodeURIComponent(String(draftData.id))}`,
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'preview' }),
          },
        );
        const validationData = await validationResponse.json().catch(() => ({}));
        if (!validationResponse.ok || validationData?.valid !== true) {
          const firstIssue = Array.isArray(validationData?.issues)
            ? validationData.issues[0]
            : null;
          throw new Error(firstIssue?.message || 'پیش‌نویس با قرارداد سرور معتبر نیست');
        }
        const route =
          step === 'submit'
            ? `/api/marketplace/product-creation/drafts/${encodeURIComponent(String(draftData.id))}`
            : platform === 'digikala'
              ? '/api/digikala/product-creation'
              : '/api/basalaam/product-creation';
        const response = await axiosRequest(route, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(
            step === 'submit'
              ? { action: 'submit', destinations: submitDestinations }
              : payloadWithDestinations,
          ),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'عملیات ناموفق بود');
        if (step === 'submit' && data?.operation?.operationId) {
          setResult({
            status: data.operation.status || 'accepted',
            operationId: String(data.operation.operationId),
            operation: data.operation,
            message: 'عملیات ثبت شد و نتیجهٔ هر مقصد پس از read-back پایش می‌شود.',
          });
          const operationToast = getProductCreationSubmitToast(data.operation);
          if (operationToast?.severity === 'success') toast.success(operationToast.message);
          else if (operationToast?.severity === 'error') toast.error(operationToast.message);
          else toast.info('عملیات ثبت شد؛ نتیجهٔ نهایی پس از read-back نمایش داده می‌شود');
          return;
        }
        setResult(data);
        setPreviewPassed(step === 'preview' && data?.valid === true);
        if (step === 'preview') {
          toast.success('اعتبارسنجی کامل شد');
        } else if (hasVerifiedProductCreationReadback(data)) {
          toast.success('ساخت محصول با read-back معتبر تأیید شد');
        } else {
          const submitToast = getProductCreationSubmitToast(data);
          if (submitToast?.severity === 'error') toast.error(submitToast.message);
          else toast.warning(submitToast?.message || 'نتیجه قطعی نیست؛ read-back معتبر دریافت نشد');
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'عملیات ناموفق بود';
        setResult({ error: message });
        toast.error(message);
      } finally {
        setLoading(false);
      }
    },
    [categoryTheme, destinations, form, platform, previewPassed],
  );

  const resetPreview = useCallback(() => setPreviewPassed(false), []);
  return { loading, result, previewPassed, resetPreview, run };
}

function parseFormValue(value: unknown) {
  if (typeof value !== 'string') return value;
  return JSON.parse(value);
}
