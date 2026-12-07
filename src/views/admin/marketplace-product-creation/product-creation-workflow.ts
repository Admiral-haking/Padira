export type ProductCreationWorkflowStepId =
  | 'source'
  | 'destination'
  | 'details'
  | 'variants'
  | 'review';

export type ProductCreationFieldIssue = {
  code: string;
  path: string;
  message: string;
  severity?: 'blocking' | 'pending';
};

export type ProductCreationWorkflowState = {
  source?: string;
  sourceKind?: 'local' | 'digikala' | 'json' | 'manual' | 'ai';
  sourceProductId?: string;
  sourceExternalId?: string;
  platform?: string;
  vendorId?: string;
  categoryId?: string;
  productTypeId?: string;
  name?: string;
  model?: string;
  variants?: Array<Record<string, unknown>>;
  attributes?: Array<Record<string, unknown>>;
  requiredAttributes?: Array<Record<string, unknown>>;
  imageUrls?: string[] | string;
  mediaCount?: number;
  destinations?: Array<Record<string, unknown>>;
  pendingIssues?: ProductCreationFieldIssue[];
  previewPassed?: boolean;
  categoryTheme?: 'no_color_no_size' | 'colored' | 'sized';
  canCreateProduct?: boolean;
};

export type ProductCreationStep = {
  id: ProductCreationWorkflowStepId;
  label: string;
  description: string;
};

export const PRODUCT_CREATION_STEPS: readonly ProductCreationStep[] = [
  { id: 'source', label: 'منبع محصول', description: 'انتخاب دادهٔ واقعی محصول' },
  { id: 'destination', label: 'مقصدها', description: 'انتخاب پنل و قوانین مقصد' },
  { id: 'details', label: 'اطلاعات اصلی', description: 'عنوان و اطلاعات پایه' },
  { id: 'variants', label: 'واریانت و رسانه', description: 'تنوع، قیمت، موجودی و تصویر' },
  { id: 'review', label: 'بازبینی و اجرا', description: 'اعتبارسنجی و ثبت نهایی' },
];

const FIELD_NAMES: Record<string, string> = {
  category_id: 'categoryId',
  product_type_id: 'productTypeId',
  vendor_id: 'vendorId',
  supplier_code: 'supplierCode',
  image_urls: 'imageUrls',
  main_image: 'mainImage',
};

function asText(value: unknown): string {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .trim();
}

function asNumber(value: unknown): number {
  const parsed = Number(asText(value).replace(/[٬,،\s]/g, ''));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function countImageUrls(value: unknown): number {
  if (Array.isArray(value)) return value.filter((item) => asText(item)).length;
  return asText(value)
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean).length;
}

function fieldName(value: string): string {
  return (
    FIELD_NAMES[value] || value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase())
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function appendIssue(output: ProductCreationFieldIssue[], path: string, value: unknown): void {
  if (typeof value === 'string' || typeof value === 'number') {
    output.push({ code: 'provider_validation', path, message: String(value) });
    return;
  }
  if (Array.isArray(value)) {
    const scalarMessages = value.every(
      (item) => typeof item === 'string' || typeof item === 'number',
    );
    value.forEach((item, index) =>
      appendIssue(output, scalarMessages ? path : `${path}.${index}`, item),
    );
    return;
  }
  if (isRecord(value)) {
    Object.entries(value).forEach(([key, item]) =>
      appendIssue(output, `${path ? `${path}.` : ''}${fieldName(key)}`, item),
    );
  }
}

function issue(
  code: string,
  path: string,
  message: string,
  severity: ProductCreationFieldIssue['severity'] = 'blocking',
): ProductCreationFieldIssue {
  return { code, path, message, severity };
}

export function mapProductCreationIssues(input: unknown): ProductCreationFieldIssue[] {
  const output: ProductCreationFieldIssue[] = [];
  if (isRecord(input) && isRecord(input.errors)) {
    Object.entries(input.errors).forEach(([key, value]) =>
      appendIssue(output, fieldName(key), value),
    );
  } else if (isRecord(input) && typeof input.error === 'string') {
    output.push(issue('provider_error', '', input.error));
  }
  return output;
}

export function validateProductCreationStep(
  step: number,
  state: ProductCreationWorkflowState,
): ProductCreationFieldIssue[] {
  const issues: ProductCreationFieldIssue[] = [];
  if (step === 0) {
    const sourceKind = asText(state.sourceKind ?? state.source);
    if (!sourceKind) {
      issues.push(issue('source_required', 'sourceKind', 'یک منبع محصول را انتخاب کنید.'));
    } else if (sourceKind === 'local' && !asText(state.sourceProductId)) {
      issues.push(
        issue('source_required', 'sourceProductId', 'یک محصول واقعی از سایت انتخاب کنید.'),
      );
    } else if (sourceKind === 'digikala' && !asText(state.sourceExternalId)) {
      issues.push(
        issue(
          'source_external_required',
          'sourceExternalId',
          'شناسهٔ محصول دیجی‌کالا خوانده نشده است.',
        ),
      );
    }
  }
  if (step === 1) {
    if (!asText(state.vendorId))
      issues.push(issue('vendor_required', 'vendorId', 'پنل یا غرفهٔ مقصد را انتخاب کنید.'));
    if (!asText(state.categoryId))
      issues.push(issue('category_required', 'categoryId', 'دستهٔ واقعی مقصد را انتخاب کنید.'));
    if (state.platform === 'snapp' && state.canCreateProduct === false) {
      issues.push(
        issue(
          'platform_unsupported',
          'platform',
          'ساخت مستقیم محصول در اسنپ‌شاپ فعلاً پشتیبانی نمی‌شود؛ فقط اتصال SKU و ویرایش کالای موجود مجاز است.',
        ),
      );
    }
  }
  if (step === 2) {
    if (!asText(state.name)) issues.push(issue('name_required', 'name', 'عنوان محصول الزامی است.'));
    if (state.platform === 'digikala' && !asText(state.model)) {
      issues.push(issue('model_required', 'model', 'مدل کالا برای دیجی‌کالا الزامی است.'));
    }
  }
  if (step === 3) {
    const variants = state.variants ?? [];
    if (!variants.length)
      issues.push(issue('variants_required', 'variants', 'حداقل یک واریانت لازم است.'));
    const seen = new Set<string>();
    variants.forEach((variant, index) => {
      const path = `variants.${index}`;
      const supplierCode = asText(variant.supplierCode ?? variant.supplier_code ?? variant.barcode);
      if (!supplierCode)
        issues.push(
          issue('supplier_code_required', `${path}.supplierCode`, 'کد فروشنده الزامی است.'),
        );
      else if (seen.has(supplierCode))
        issues.push(
          issue('duplicate_supplier_code', `${path}.supplierCode`, 'کد فروشنده تکراری است.'),
        );
      else seen.add(supplierCode);
      if (!(asNumber(variant.price) > 0))
        issues.push(issue('price_invalid', `${path}.price`, 'قیمت باید بیشتر از صفر باشد.'));
      if (!(asNumber(variant.stock) >= 0))
        issues.push(issue('stock_invalid', `${path}.stock`, 'موجودی نمی‌تواند منفی باشد.'));
      if (
        state.categoryTheme === 'colored' &&
        !asText(variant.colorId ?? variant.color_id ?? variant.color ?? variant.colorLabel)
      ) {
        issues.push(issue('color_required', `${path}.colorId`, 'رنگ واریانت مشخص نشده است.'));
      }
      if (
        state.categoryTheme === 'sized' &&
        !asText(variant.sizeId ?? variant.size_id ?? variant.size ?? variant.sizeLabel)
      ) {
        issues.push(issue('size_required', `${path}.sizeId`, 'سایز واریانت مشخص نشده است.'));
      }
    });

    const requiredAttributes = (state.requiredAttributes ?? []).filter(
      (attribute) => attribute.required !== false,
    );
    const attributes = state.attributes ?? [];
    const missingAttributes = requiredAttributes.filter((required) => {
      const requiredId = asText(required.id ?? required.key ?? required.attributeId);
      if (!requiredId) return false;
      return !attributes.some((attribute) => {
        const attributeId = asText(attribute.id ?? attribute.key ?? attribute.attributeId);
        return attributeId === requiredId && asText(attribute.value ?? attribute.values);
      });
    });
    if (missingAttributes.length) {
      issues.push(
        issue(
          'required_attribute_missing',
          'attributes',
          `${missingAttributes.length.toLocaleString('fa-IR')} ویژگی اجباری مقصد هنوز مقدار ندارد.`,
        ),
      );
    }

    const mediaCount = state.mediaCount ?? countImageUrls(state.imageUrls);
    if (mediaCount <= 0) {
      issues.push(issue('media_required', 'imageUrls', 'حداقل یک تصویر برای محصول لازم است.'));
    }
  }
  if (step === 4 && state.previewPassed !== true) {
    issues.push(issue('preview_required', 'preview', 'ابتدا اعتبارسنجی و پیش‌نمایش را اجرا کنید.'));
  }
  return issues;
}

export function getNextProductCreationStep(
  current: number,
  state: ProductCreationWorkflowState,
): number | null {
  if (current < 0 || current >= PRODUCT_CREATION_STEPS.length) return null;
  if (validateProductCreationStep(current, state).some((item) => item.severity !== 'pending'))
    return null;
  return current < PRODUCT_CREATION_STEPS.length - 1 ? current + 1 : null;
}

export function getPreviousProductCreationStep(current: number): number | null {
  return current > 0 && current < PRODUCT_CREATION_STEPS.length ? current - 1 : null;
}

export function buildProductCreationSummary(
  state: ProductCreationWorkflowState,
  activeStep?: number,
) {
  const issues =
    activeStep === undefined
      ? [0, 1, 2, 3, 4].flatMap((step) => validateProductCreationStep(step, state))
      : validateProductCreationStep(activeStep, state);
  const pendingIssues = state.pendingIssues?.length ?? 0;
  const sourceLabels: Record<string, string> = {
    local: 'محصول سایت',
    digikala: 'import دیجی‌کالا',
    json: 'JSON/API',
    manual: 'ورود دستی',
    ai: 'پیشنهاد هوش مصنوعی',
  };
  return {
    sourceLabel: sourceLabels[state.sourceKind || state.source || 'local'] || 'منبع محصول',
    destinationCount: countDestinations(state),
    variantCount: state.variants?.length || 0,
    blockingIssues: issues.filter((item) => item.severity !== 'pending').length,
    pendingIssues,
    activeStep,
    issues,
  };
}

export type ProductCreationReviewStatus = 'ready' | 'attention' | 'pending';

export type ProductCreationReviewItem = {
  id: ProductCreationWorkflowStepId;
  step: number;
  label: string;
  detail: string;
  status: ProductCreationReviewStatus;
};

const REVIEW_SOURCE_LABELS: Record<string, string> = {
  local: 'محصول انتخابی از سایت',
  digikala: 'محصول واردشده از دیجی‌کالا',
  json: 'دادهٔ نرمال‌شده از JSON/API',
  manual: 'ورود دستی',
  ai: 'پیشنهاد هوش مصنوعی؛ قابل ویرایش',
};

function hasBlockingStepIssues(step: number, state: ProductCreationWorkflowState): boolean {
  return validateProductCreationStep(step, state).some((item) => item.severity !== 'pending');
}

function countDestinations(state: ProductCreationWorkflowState): number {
  const seen = new Set<string>();
  const add = (platform: unknown, vendorId: unknown, categoryId: unknown) => {
    const vendor = asText(vendorId);
    const category = asText(categoryId);
    if (vendor && category) seen.add(`${asText(platform) || 'unknown'}:${vendor}:${category}`);
  };

  add(state.platform, state.vendorId, state.categoryId);
  (state.destinations ?? []).forEach((destination) => {
    add(destination.platform ?? state.platform, destination.vendorId, destination.categoryId);
  });
  return seen.size;
}

export function buildProductCreationReviewChecklist(
  state: ProductCreationWorkflowState,
): ProductCreationReviewItem[] {
  const sourceKind = asText(state.sourceKind ?? state.source);
  const variants = state.variants ?? [];
  const destinationCount = countDestinations(state);
  const previousStepsBlocked = [0, 1, 2, 3].some((step) => hasBlockingStepIssues(step, state));
  const sourceSelected = Boolean(
    sourceKind &&
    ((sourceKind === 'local' && asText(state.sourceProductId)) ||
      (sourceKind === 'digikala' && asText(state.sourceExternalId)) ||
      ['json', 'manual', 'ai'].includes(sourceKind)),
  );

  return [
    {
      id: 'source',
      step: 0,
      label: 'منبع محصول',
      detail: sourceSelected
        ? REVIEW_SOURCE_LABELS[sourceKind] || 'منبع انتخاب‌شده'
        : 'هنوز منبع واقعی انتخاب نشده است',
      status: sourceSelected ? 'ready' : 'attention',
    },
    {
      id: 'destination',
      step: 1,
      label: 'مقصد و قوانین',
      detail:
        destinationCount > 0
          ? `${destinationCount.toLocaleString('fa-IR')} مقصد با پنل و دستهٔ انتخابی`
          : 'پنل، غرفه و دستهٔ مقصد را انتخاب کنید',
      status: hasBlockingStepIssues(1, state) ? 'attention' : 'ready',
    },
    {
      id: 'details',
      step: 2,
      label: 'اطلاعات اصلی',
      detail: asText(state.name) || 'عنوان محصول هنوز تکمیل نشده است',
      status: hasBlockingStepIssues(2, state) ? 'attention' : 'ready',
    },
    {
      id: 'variants',
      step: 3,
      label: 'واریانت و رسانه',
      detail: variants.length
        ? `${variants.length.toLocaleString('fa-IR')} واریانت؛ کد، قیمت، موجودی و تصویر را بررسی کنید`
        : 'حداقل یک واریانت اضافه کنید',
      status: hasBlockingStepIssues(3, state) ? 'attention' : 'ready',
    },
    {
      id: 'review',
      step: 4,
      label: 'بازبینی و اجرا',
      detail: state.previewPassed
        ? 'پیش‌نمایش معتبر است؛ نتیجه فقط با read-back موفق نهایی می‌شود'
        : previousStepsBlocked
          ? 'ابتدا موارد قرمز مرحله‌های قبل را اصلاح کنید'
          : 'پیش‌نمایش سرور هنوز اجرا نشده است',
      status: previousStepsBlocked ? 'attention' : state.previewPassed ? 'ready' : 'pending',
    },
  ];
}
