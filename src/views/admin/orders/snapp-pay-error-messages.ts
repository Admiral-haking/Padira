export function resolveSnappPayMutationError(reason?: string, code?: number): string {
  switch (reason) {
    case 'transaction_not_found':
      return 'تراکنش اسنپ‌پی پیدا نشد.';
    case 'invoice_not_found':
      return 'فاکتور سفارش پیدا نشد.';
    case 'transaction_payment_token_missing':
      return 'Payment Token سفارش موجود نیست.';
    case 'snapppay_update_amount_not_reduced':
      return 'مبلغ آپدیت باید از مبلغ اولیه سفارش کمتر باشد.';
    case 'snapppay_update_single_item_only_cancel':
      return 'فقط یک آیتم در سفارش باقی مانده است؛ در این مرحله فقط لغو کامل مجاز است.';
    case 'snapppay_update_cart_list_missing':
      return 'اطلاعات cartList برای آپدیت کامل نیست.';
    case 'snapppay_update_cart_items_missing':
      return 'حداقل یک آیتم باید در cartItems باقی بماند.';
    case 'snapppay_update_invalid_payload':
    case 'snapppay_update_invalid_amount':
      return 'داده‌های آپدیت اسنپ‌پی نامعتبر است.';
    case 'snapppay_status_check_failed':
      return 'استعلام وضعیت اسنپ‌پی قبل از آپدیت ناموفق بود.';
    case 'snapppay_settle_before_update_failed':
      return 'تسویه تراکنش قبل از آپدیت انجام نشد. لطفاً دوباره تلاش کنید.';
    case 'snapppay_transaction_not_ready_for_update':
      return 'وضعیت تراکنش در اسنپ‌پی برای آپدیت مناسب نیست.';
    case 'snapppay_update_failed':
      if (code === 1011)
        return 'وضعیت تراکنش برای آپدیت مناسب نیست. ابتدا وضعیت را در اسنپ‌پی بررسی کنید.';
      if (code === 1042) return 'مبلغ جدید باید کمتر یا مساوی مبلغ قبلی باشد.';
      if (code === 1053) return 'درخواست قبلی در حال پردازش است. چند لحظه بعد دوباره تلاش کنید.';
      if (code === 1078) return 'سفارش‌های دارای کد تخفیف اسنپ‌پی قابل ویرایش نیستند.';
      return code ? `آپدیت اسنپ‌پی رد شد (Code: ${code}).` : 'آپدیت اسنپ‌پی رد شد.';
    case 'snapppay_cancel_failed':
      return code ? `کنسل اسنپ‌پی رد شد (Code: ${code}).` : 'کنسل اسنپ‌پی رد شد.';
    default:
      return reason?.startsWith('transaction_status_')
        ? 'وضعیت فعلی تراکنش اجازه این عملیات را نمی‌دهد.'
        : 'عملیات اسنپ‌پی انجام نشد.';
  }
}
