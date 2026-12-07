import * as React from 'react';
import {
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  InputAdornment,
  CircularProgress,
  Stack,
  Typography,
  Chip,
  Button,
  Tooltip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  InputBase,
  useTheme,
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { SYSTEM_PRODUCT_PROMPT } from '../constants/product-propmt';
import { ShinyText } from '@/components/react-bits/shiny';
import { useFormContext } from 'react-hook-form';
import { useEasyLLM } from 'easy-llm-call/react';
import { toast } from 'sonner';
import { FuzzyText } from '@/components/react-bits';
import ProductLLMRender from './llm-product-render';
import { ImageUploader } from '@/components/image-uploader';
import useLocalStorage from '@/hooks/use-localStorage';
import {
  type AIProductChatDialogProps,
  type LLMToolCall,
  summarizeProductForm,
} from './llm-text-helpers';
import { summarizeValidation } from '../../product-types/components/llm-text-helpers';
import { compactCategoriesForPrompt, compactProductTypeForPrompt } from '@/ai/prompt-payloads';
import { MessageBubble } from './message-bubble';
import { readDigikalaParentProducts, readMarketplaceContext } from '../ai-product-data-api';
import { buildSafeProductTypeValueUpdate } from '../product-type-safe-update';
import { normalizeAIProductFormValue } from '../ai-form-value-normalizer';
import { colorLookupToken } from '../ai-product-attribute-utils';
import { buildKnownColorRepairs } from '../ai-product-repair';
import { buildMissingAttributeValuesUpdate } from '../ai-product-value-sync';
import { buildAiImageContext as buildImageContext } from '../ai-product-image-context';
import { moveMediaIdToPrimary } from './product-media-order';
import { prepareAppendedVariant } from './product-variant-input';
import { registerFormValueTools } from './register-form-value-tools';

export function useAIProductChatDialogController(props: AIProductChatDialogProps) {
  const {
    categories,
    productTypes,
    onTypeUpdate,
    createEmptyVariant,
    open,
    onClose,
    title = 'افزودن با هوش مصنوعی',
    formError,
    schema,
    append,
    remove,
  } = props;

  const theme = useTheme();
  const lastNoticeRef = React.useRef<string>('');
  const sendLockRef = React.useRef(false);
  const [url] = useLocalStorage('llm');
  const [includeVariantImagesForAi, setIncludeVariantImagesForAi] = React.useState(true);
  const [variantImageAsPrimary, setVariantImageAsPrimary] = React.useState(true);
  const {
    messages,
    loading,
    send,
    errors: { axiosErrors, errors: easyLLMErrors, toolErrors },
    llm,
    setMessages,
  } = useEasyLLM({
    // The system prompt is resent on every turn, so the catalogue baked into it is
    // the single largest recurring cost here — compact both lists to the fields the
    // model selects from (see @/ai/prompt-payloads).
    systemPrompt: SYSTEM_PRODUCT_PROMPT.replace(
      '__TYPES__',
      JSON.stringify((productTypes ?? []).map(compactProductTypeForPrompt).filter(Boolean)),
    ).replace('__CATEGORIES__', JSON.stringify(compactCategoriesForPrompt(categories))),
    url: url || '/api/ai/extract',
    retries: 1,
    retryDelay: 5e3,
    onError(err) {
      // easy-llm can report the same provider failure once per retry. Keep the
      // transcript as the source of truth and show one actionable notice only.
      const message = err?.message || 'پاسخ هوش مصنوعی دریافت نشد.';
      if (lastNoticeRef.current === message) return;
      lastNoticeRef.current = message;
      toast.error(message, { id: `product-ai-${message}` });
    },
    onToolError(name, id, err) {
      const message = `اجرای «${name}» انجام نشد: ${err?.message || 'خطای نامشخص'}`;
      if (lastNoticeRef.current === message) return;
      lastNoticeRef.current = message;
      toast.error(message, { id: `product-ai-tool-${id || name}` });
    },
  });

  const {
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext<any>();

  /**
   * Repair only deterministic color aliases from the selected product type.
   * AI must never invent a key for a value that is not in the database.
   */
  function repairKnownColorValues(): string[] {
    const values = getValues();
    const repairs = buildKnownColorRepairs(values, productTypes ?? []);
    repairs.forEach(({ path, nextKey }) => {
      setValue(path, nextKey, {
        shouldTouch: true,
        shouldDirty: true,
        shouldValidate: true,
      });
    });
    return repairs.map(({ path, current, nextKey }) => `${path}: ${String(current)} -> ${nextKey}`);
  }

  /** Add new values from the current form to the selected type, then repair keys. */
  async function syncMissingAttributeValues(): Promise<string[]> {
    const values = getValues();
    const type = (productTypes ?? []).find(
      (item: any) => String(item?.id ?? item?._id ?? '') === String(values?.productTypeId ?? ''),
    );
    if (!type || !Array.isArray(type.attributes) || !Array.isArray(values?.variants)) return [];

    const variants = values.variants as any[];
    const sync = buildMissingAttributeValuesUpdate(type, variants);
    if (!sync) return [];
    await onTypeUpdate({ ...type, attributes: sync.attributes });
    sync.colorRepairs.forEach(({ variantIndex, attributeKey, nextKey }) => {
      setValue(`variants.${variantIndex}.attributeValues.${attributeKey}`, nextKey, {
        shouldDirty: true,
        shouldValidate: true,
      });
    });
    return sync.additions;
  }

  const buildAiImageContext = React.useCallback(() => {
    return buildImageContext(getValues(), includeVariantImagesForAi, variantImageAsPrimary);
  }, [getValues, includeVariantImagesForAi, variantImageAsPrimary]);

  registerFormValueTools({
    llm,
    setValue,
    getValues,
    summarize: (values) => summarizeProductForm(values),
    normalize: normalizeAIProductFormValue,
  });

  llm.registerTool('variants_append', {
    desc: 'for appending a new row to variants. it will return full form object.',
    props: {
      variant: {
        desc: 'variant object to append to form',
        required: true,
        type: 'object',
      },
    },
    func: ({ variant }) => {
      const prepared = prepareAppendedVariant(variant);
      if (prepared) append(prepared);
      else createEmptyVariant();
      return summarizeProductForm(getValues());
    },
    type: 'auto',
  });
  llm.registerTool('variants_remove', {
    desc: 'remove a variant by index. it will return full form object.',
    props: {
      index: {
        desc: 'the index of the variant you want to remove',
        required: true,
        type: 'number',
      },
    },
    func: ({ index }) => {
      remove(index);
      return summarizeProductForm(getValues());
    },
    type: 'auto',
  });

  llm.registerTool('update_product_type', {
    desc: 'safely extend color/enum values of the selected product type. Structural changes are ignored to protect the database contract.',
    props: {
      productType: {
        type: 'object',
        desc: 'the updated product type object with new values you added',
        required: true,
      },
    },
    func: async ({ productType }) => {
      const values = getValues();
      const current = (productTypes ?? []).find(
        (item: any) => String(item?.id ?? item?._id ?? '') === String(values?.productTypeId ?? ''),
      );
      if (!current) throw new Error('نوع محصول انتخاب‌شده در کاتالوگ پیدا نشد.');
      const safeUpdate = buildSafeProductTypeValueUpdate(current, productType);
      await onTypeUpdate(safeUpdate);
      return JSON.stringify(safeUpdate);
    },
    type: 'auto',
  });

  llm.registerTool('check_errors', {
    desc: 'validate the form and automatically persist deterministic missing color, size, and enum values found in current variants to the selected product type before validation',
    func: async () => {
      const additions = await syncMissingAttributeValues();
      const repairs = repairKnownColorValues();
      // safeParse echoes the entire parsed form back under `data` on success —
      // state the model already has. Only the verdict and the issues travel.
      const validation = summarizeValidation(schema.safeParse(getValues()));
      const changes = [
        ...additions.map((item) => `مقدار جدید ثبت شد: ${item}`),
        ...repairs.map((item) => `کلید اصلاح شد: ${item}`),
      ];
      return changes.length
        ? `${validation}\nاصلاح خودکار از روی نوع محصول:\n${changes.join('\n')}`
        : validation;
    },
    type: 'auto',
  });

  llm.registerTool('read_marketplace_connections', {
    desc: 'read-only: inspect every saved Digikala, Basalam and Snapp connection for this product. The response includes matches found by product id, variant id or barcode, Digikala parent product ids, vendor rows, prices, stock and linkage issues. Always use before answering marketplace questions; never changes the form.',
    func: async () => {
      const productId = getValues('id') || getValues('_id');
      if (!productId) return JSON.stringify({ error: 'product_not_saved_yet' });
      return readMarketplaceContext(String(productId));
    },
    type: 'auto',
  });

  llm.registerTool('read_digikala_parent_product', {
    desc: 'read-only: after read_marketplace_connections, load the public Digikala parent product data for its linked dgkProductId values. Use this to compare the parent product and variants with the current form. It does not mutate stock or prices.',
    props: {
      dgkProductIds: {
        type: 'array',
        desc: 'Digikala parent product ids returned by read_marketplace_connections; maximum 3 ids',
        required: true,
      },
    },
    func: async ({ dgkProductIds }) => {
      return readDigikalaParentProducts(dgkProductIds);
    },
    type: 'auto',
  });

  llm.registerTool('set_variant_mediaIds', {
    desc: 'ask user to add or reorder images for a variant. mediaIds order matters; first mediaId is the primary image.',
    props: {
      index: {
        desc: 'the index of the variant you want to user to add mediaIds',
        required: true,
        type: 'number',
      },
    },
    func: () => {
      return '';
    },
    type: 'cut-for-user',
  });

  llm.registerTool('set_variant_primary_media', {
    desc: 'set one existing mediaId as the primary image of a variant by moving it to the first position in mediaIds. It returns full form object.',
    props: {
      index: {
        desc: 'the index of the variant',
        required: true,
        type: 'number',
      },
      mediaId: {
        desc: 'existing mediaId that should become the primary image',
        required: true,
        type: 'string',
      },
    },
    func: ({ index, mediaId }) => {
      const next = moveMediaIdToPrimary(getValues(`variants.${index}.mediaIds`), mediaId);
      setValue(`variants.${index}.mediaIds`, next, {
        shouldTouch: true,
        shouldDirty: true,
      });
      return summarizeProductForm(getValues());
    },
    type: 'auto',
  });

  const [input, setInput] = React.useState('');
  const viewportRef = React.useRef<HTMLDivElement | null>(null);

  // Auto-scroll on message add
  React.useEffect(() => {
    viewportRef.current?.scrollTo({
      top: viewportRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading]);

  const handleClose = () => {
    onClose?.();
  };
  function handleSend() {
    const text = input.trim();
    if (!text || loading || sendLockRef.current) return;
    sendLockRef.current = true;
    const last = messages[messages.length - 1];

    if (last.tool_calls?.length) {
      setMessages((arr) => [
        ...arr,
        ...(last.tool_calls || [])
          .filter((x) => x.function.name === 'set_variant_mediaIds')
          .map(
            (x) =>
              ({
                timestamp: Date.now(),
                tool_call_id: x.id,
                role: 'tool',
                content: 'cancelled',
              }) as const,
          ),
      ]);

      sendLockRef.current = false;
      return toast.warning('انتخاب تصویر لغو شد؛ حالا می‌توانید درخواست را دوباره ارسال کنید.', {
        id: 'product-ai-image-cancelled',
      });
    }
    send({
      message: {
        role: 'user',
        content: text,
      },
      backgroundContext: [
        'CURRENT PRODUCT FORM (READ ONLY):',
        summarizeProductForm(getValues()),
        buildAiImageContext(),
      ].join('\n'),
      model: 'deepseek-v4-flash',
      tool_choice: 'auto',
    } as any);
    setInput('');
    // Keep a short client-side debounce as well as the loading check. React state
    // may not have rendered the loading state before a double click arrives.
    window.setTimeout(() => {
      sendLockRef.current = false;
    }, 750);
  }

  // Enter to send, Shift+Enter for newline
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  React.useEffect(() => {
    if (!formError) return;
    setInput(`خطای بازگشتی : ${formError}`);
  }, [formError]);

  React.useEffect(() => {
    if (!errors) return;
    try {
      if (Object.keys(errors).length === 0) return;
      setInput(`خطای اعتبار سنجی:\n${JSON.stringify(errors)}`);
    } catch {}
  }, [errors]);

  return {
    props,
    categories,
    productTypes,
    onTypeUpdate,
    createEmptyVariant,
    open,
    onClose,
    title,
    formError,
    schema,
    append,
    remove,
    theme,
    url,
    includeVariantImagesForAi,
    setIncludeVariantImagesForAi,
    variantImageAsPrimary,
    setVariantImageAsPrimary,
    messages,
    loading,
    send,
    axiosErrors,
    easyLLMErrors,
    toolErrors,
    llm,
    setMessages,
    setValue,
    getValues,
    errors,
    buildAiImageContext,
    input,
    setInput,
    viewportRef,
    handleClose,
    handleSend,
    onKeyDown,
  };
}
