import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { buildProductCopyPrompt } from './product-copy-prompt';
import { fetchDigikalaProductSource } from './product-import-api';
import type { CategoryOption, ProductTypeOption } from './product-dto-types';
import type { ProductFormValues } from './save-types';

type Options = {
  source: string;
  productTypes: ProductTypeOption[];
  categories: CategoryOption[];
  getCurrentForm: () => ProductFormValues;
};

export function useProductPromptCopy({
  source,
  productTypes,
  categories,
  getCurrentForm,
}: Options) {
  const [copyingProductPrompt, setCopyingProductPrompt] = useState(false);

  const handleCopyProductPrompt = useCallback(async () => {
    const normalizedSource = source.trim();
    if (!normalizedSource) {
      toast.error('لینک یا کد محصول دیجی‌کالا را وارد کنید.');
      return;
    }

    setCopyingProductPrompt(true);
    try {
      const payload = await fetchDigikalaProductSource(normalizedSource);
      const prompt = buildProductCopyPrompt({
        digikalaProduct: payload.product,
        productTypes,
        categories,
        currentForm: getCurrentForm(),
      });
      await navigator.clipboard.writeText(prompt);
      toast.success(`پرامپت کامل محصول «${payload.product.titleFa}» کپی شد.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'کپی پرامپت ممکن نشد.');
    } finally {
      setCopyingProductPrompt(false);
    }
  }, [categories, getCurrentForm, productTypes, source]);

  return { copyingProductPrompt, handleCopyProductPrompt };
}
