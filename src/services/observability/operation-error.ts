import { classifyDigikalaError } from '@/services/digikala/error-classifier';
const textOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error ?? 'خطای نامشخص');

/** Keep the provider code while giving the operator an actionable Persian explanation. */
export function explainOperationError(error: unknown) {
  const raw = textOf(error);
  const value = raw.toLocaleLowerCase('en-US');
  if (
    value.includes('digikala') ||
    value.includes('variant_photo') ||
    value.includes('readback_mismatch')
  ) {
    const classified = classifyDigikalaError({ message: raw });
    return `${classified.messageFa} اقدام: ${classified.nextAction}. (${raw})`;
  }
  if (value.includes('marketplace_stock_push_wait_timeout'))
    return `زمان انتظار برای پایان ارسال موجودی تمام شد؛ نتیجه هنوز قطعی نیست و عملیات در صف بررسی می‌شود. (${raw})`;
  if (value.includes('429') || value.includes('rate limit') || value.includes('too many requests'))
    return `مارکت‌پلیس به‌دلیل تعداد زیاد درخواست‌ها موقتاً پاسخ نداد؛ ارسال باید بعد از وقفه و با retry انجام شود. (${raw})`;
  if (value.includes('readback_mismatch'))
    return `پاسخ اولیه با مقدار واقعی مارکت‌پلیس یکی نیست؛ اعمال موفق تأیید نشده و باید دوباره read-back شود. (${raw})`;
  if (value.includes('seller_code_missing'))
    return `کد فروشندگی این غرفه ثبت نشده است؛ درخواست هنوز قابل ارسال نیست. (${raw})`;
  if (value.includes('duplicate_sku') || value.includes('target_mismatch'))
    return `برای این بارکد چند رکورد یا مقصد متفاوت پیدا شده است؛ ابتدا نگاشت یکتا اصلاح شود. (${raw})`;
  if (value.includes('validation failed') || value.includes('http 400'))
    return `مارکت‌پلیس درخواست را به‌دلیل داده یا وضعیت نامعتبر رد کرد؛ جزئیات پاسخ سرویس باید بررسی شود. (${raw})`;
  if (value.includes('401') || value.includes('403'))
    return `دسترسی یا توکن مارکت‌پلیس معتبر نیست؛ تا اصلاح دسترسی این مورد موفق محسوب نمی‌شود. (${raw})`;
  if (value.includes('timeout') || value.includes('timed out') || value.includes('econnreset'))
    return `ارتباط با سرویس در زمان مقرر تمام شد؛ نتیجه قطعی نیست و باید با شناسه همان عملیات دوباره بررسی شود. (${raw})`;
  return raw;
}

export function operationResultState(statuses: Array<{ status?: string; error?: string }>) {
  const failed = statuses.filter((item) => item.status === 'failed').length;
  const succeeded = statuses.filter((item) =>
    ['applied', 'succeeded', 'confirmed'].includes(String(item.status)),
  ).length;
  if (!statuses.length) return 'skipped' as const;
  if (!failed) return 'succeeded' as const;
  if (!succeeded) return 'failed' as const;
  return 'partial' as const;
}
