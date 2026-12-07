export type DigikalaErrorCategory =
  | 'validation'
  | 'auth'
  | 'missing'
  | 'rate_limit'
  | 'upstream'
  | 'network'
  | 'readback_mismatch'
  | 'mapping_ambiguity'
  | 'unknown';
export type DigikalaErrorClassification = {
  category: DigikalaErrorCategory;
  retryable: boolean;
  statusCode?: number;
  messageFa: string;
  nextAction: string;
};
export function classifyDigikalaError(input: {
  statusCode?: number;
  message?: string;
  data?: unknown;
}): DigikalaErrorClassification {
  const status = input.statusCode;
  const raw =
    `${input.message ?? ''} ${typeof input.data === 'string' ? input.data : JSON.stringify(input.data ?? '')}`.toLowerCase();
  if (raw.includes('readback_mismatch'))
    return {
      category: 'readback_mismatch',
      retryable: true,
      statusCode: status,
      messageFa: 'مقدار مقصد با مقدار مورد انتظار یکی نیست و باید دوباره بررسی شود.',
      nextAction: 'reconcile',
    };
  if (raw.includes('ambiguous') || raw.includes('duplicate_sku') || raw.includes('target_mismatch'))
    return {
      category: 'mapping_ambiguity',
      retryable: false,
      statusCode: status,
      messageFa: 'نگاشت واریانت یکتا نیست؛ ابتدا اتصال مقصد را اصلاح کنید.',
      nextAction: 'fix_mapping',
    };
  if (
    status === 400 ||
    /validation failed|reference.?price|variant.?photo|invalid color|رنگ/.test(raw)
  )
    return {
      category: 'validation',
      retryable: false,
      statusCode: status,
      messageFa:
        'دیجی‌کالا داده یا وضعیت واریانت را نپذیرفت؛ عکس تأییدشده، رنگ و قیمت مرجع را بررسی کنید.',
      nextAction: 'fix_payload',
    };
  if (status === 401 || status === 403 || raw.includes('unauthorized'))
    return {
      category: 'auth',
      retryable: false,
      statusCode: status,
      messageFa: 'احراز هویت یا دسترسی پنل دیجی‌کالا معتبر نیست.',
      nextAction: 'check_credentials',
    };
  if (status === 404)
    return {
      category: 'missing',
      retryable: false,
      statusCode: status,
      messageFa: 'واریانت یا منبع در دیجی‌کالا پیدا نشد.',
      nextAction: 'verify_target',
    };
  if (status === 408 || status === 429 || raw.includes('timeout') || raw.includes('timed out'))
    return {
      category: status === 429 ? 'rate_limit' : 'upstream',
      retryable: true,
      statusCode: status,
      messageFa:
        'پاسخ دیجی‌کالا دیر رسید یا محدودیت موقت اعمال شد؛ عملیات در صف بررسی مجدد قرار می‌گیرد.',
      nextAction: 'retry_with_backoff',
    };
  if (
    (status ?? 0) >= 500 ||
    raw.includes('eai_again') ||
    raw.includes('econnreset') ||
    raw.includes('enotfound')
  )
    return {
      category: status && status >= 500 ? 'upstream' : 'network',
      retryable: true,
      statusCode: status,
      messageFa: 'سرویس یا شبکه دیجی‌کالا موقتاً در دسترس نبود؛ نتیجه قطعی نیست.',
      nextAction: 'reconcile',
    };
  return {
    category: 'unknown',
    retryable: false,
    statusCode: status,
    messageFa: 'خطای ناشناخته دیجی‌کالا؛ جزئیات فنی باید بررسی شود.',
    nextAction: 'inspect',
  };
}
