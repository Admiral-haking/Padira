import {
  PRODUCT_CREATION_STEPS,
  type ProductCreationFieldIssue,
} from './product-creation-workflow';

export function getVisibleProductCreationStep(
  activeStep: number,
  stepCount = PRODUCT_CREATION_STEPS.length,
) {
  const lastStep = Math.max(0, stepCount - 1);
  const safeStep = Math.min(Math.max(Number.isFinite(activeStep) ? activeStep : 0, 0), lastStep);
  return { activeStep: safeStep, visibleSteps: [safeStep] };
}

export function getProductCreationFooterLabels(
  activeStep: number,
  stepCount = PRODUCT_CREATION_STEPS.length,
  previewPassed = true,
) {
  const { activeStep: safeStep } = getVisibleProductCreationStep(activeStep, stepCount);
  const labels = PRODUCT_CREATION_STEPS.map((step) => step.label);
  const nextLabels = [
    'ادامه به مقصدها',
    'ادامه به اطلاعات اصلی',
    'ادامه به واریانت و رسانه',
    'ادامه به بازبینی',
    'ثبت در مقصدها',
  ];
  return {
    back: safeStep > 0 ? `بازگشت به ${labels[safeStep - 1]}` : null,
    next:
      safeStep === PRODUCT_CREATION_STEPS.length - 1 && !previewPassed
        ? 'اعتبارسنجی و پیش‌نمایش'
        : nextLabels[safeStep] || 'ادامه',
  };
}

export type ProductCreationStepGuidance = {
  title: string;
  action: string;
  outcome: string;
};

const PRODUCT_CREATION_STEP_GUIDANCE: ProductCreationStepGuidance[] = [
  {
    title: 'از یک منبع معتبر شروع کنید',
    action: 'محصول سایت را انتخاب کنید یا یکی از روش‌های import را باز کنید.',
    outcome: 'عنوان، تصاویر و واریانت‌های اولیه قبل از ارسال قابل ویرایش می‌شوند.',
  },
  {
    title: 'مقصد و قوانین واقعی را انتخاب کنید',
    action: 'پلتفرم، غرفه، دسته و نوع کالای مقصد را مشخص کنید.',
    outcome: 'واحد قیمت و فیلدهای اجباری همان مقصد برای فرم فعال می‌شوند.',
  },
  {
    title: 'اطلاعات اصلی را کامل کنید',
    action: 'عنوان، مدل، توضیحات و ابعاد بسته‌بندی را مرور کنید.',
    outcome: 'اطلاعات پایهٔ قابل قبول برای preview سرور آماده می‌شود.',
  },
  {
    title: 'واریانت و رسانه را بررسی کنید',
    action: 'کد فروشنده، رنگ/سایز، قیمت، موجودی و تصویر اصلی را تکمیل کنید.',
    outcome: 'خطاهای هر ردیف پیش از ثبت نهایی به فیلد مربوط لینک می‌شوند.',
  },
  {
    title: 'نتیجه را با read-back بررسی کنید',
    action: 'ابتدا preview سرور و سپس ثبت نهایی را اجرا کنید.',
    outcome: 'فقط نتیجهٔ دارای read-back معتبر موفق نهایی محسوب می‌شود.',
  },
];

export function getProductCreationStepGuidance(activeStep: number): ProductCreationStepGuidance {
  const safeStep = Math.min(
    Math.max(Number.isFinite(activeStep) ? Math.trunc(activeStep) : 0, 0),
    PRODUCT_CREATION_STEP_GUIDANCE.length - 1,
  );
  return PRODUCT_CREATION_STEP_GUIDANCE[safeStep];
}

export function getProductCreationAdvancedToolsState(open: boolean) {
  return open
    ? {
        label: 'بستن ابزارهای پیشرفته',
        description: 'ابزارهای تخصصی باز هستند؛ برای تمرکز بیشتر می‌توانید آن‌ها را ببندید.',
      }
    : {
        label: 'ابزارهای پیشرفته',
        description: 'AI، JSON خام و جزئیات تخصصی فقط در صورت نیاز نمایش داده می‌شوند.',
      };
}

export function splitProductCreationIssues(issues: ProductCreationFieldIssue[]) {
  return {
    blocking: issues.filter((item) => item.severity !== 'pending'),
    pending: issues.filter((item) => item.severity === 'pending'),
  };
}

export function buildProductCreationErrorLinks(issues: ProductCreationFieldIssue[]) {
  const seen = new Set<string>();
  return issues.flatMap((item) => {
    const path = item.path.trim();
    if (!path) return [];
    const id = path.startsWith('variants.')
      ? `variant-${path.slice('variants.'.length).replaceAll('.', '-')}`
      : path === 'sourceKind' || path === 'sourceExternalId'
        ? 'sourceProductId'
        : path;
    if (seen.has(id)) return [];
    seen.add(id);
    return [{ id, label: item.message }];
  });
}
