import { formatJalali } from '@/lib/jalali';
import type { OfferRestrictionSummary } from '@/services/orders/offerService';

const NUMBER_FORMATTER = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });

export function formatTomanFa(value: number): string {
  return `${NUMBER_FORMATTER.format(Math.max(0, Math.floor(value)))} تومان`;
}

function formatCount(value: number): string {
  return NUMBER_FORMATTER.format(Math.max(0, Math.floor(value)));
}

/**
 * The conditions of a code as short labels. Shown next to the code both while it
 * applies (so the customer knows the rules they are meeting) and while it does
 * not (so they know what to change).
 */
export function describeOfferRestrictions(
  restrictions: OfferRestrictionSummary | undefined,
): string[] {
  if (!restrictions) return [];
  const labels: string[] = [];

  if (restrictions.type === 'percentage' && restrictions.amount != null) {
    labels.push(`${formatCount(restrictions.amount)}٪ تخفیف`);
  } else if (restrictions.type === 'absolute' && restrictions.amount != null) {
    labels.push(`${formatTomanFa(restrictions.amount)} تخفیف`);
  } else if (restrictions.type === 'transport') {
    labels.push('ارسال رایگان');
  }

  if (restrictions.minOrderSubtotal) {
    labels.push(`حداقل خرید ${formatTomanFa(restrictions.minOrderSubtotal)}`);
  }
  if (restrictions.endsAt) {
    labels.push(`اعتبار تا ${formatJalali(restrictions.endsAt)}`);
  }
  if (restrictions.firstOrderOnly) {
    labels.push('فقط برای اولین خرید');
  }
  if (restrictions.cartRecoveryOnly) {
    labels.push('ویژه بازیابی سبد خرید');
  }
  if (restrictions.usageLimitPerUser && restrictions.usageLimitPerUser > 0) {
    labels.push(`حداکثر ${formatCount(restrictions.usageLimitPerUser)} بار برای هر کاربر`);
  }
  if (restrictions.limitedToSelection) {
    labels.push('فقط روی کالاهای مشمول این کد');
  }
  if (restrictions.limitedToUsers) {
    labels.push('ویژه کاربران منتخب');
  }

  return labels;
}

export type OfferRejectionText = {
  message: string;
  /** The concrete next step, when there is one the customer can act on. */
  hint?: string;
};

/**
 * Turn a validator reason code into text a customer can act on. The generic
 * "کد تخفیف معتبر نیست" hides the one thing they need — which rule they missed
 * and, for a minimum-spend code, exactly how far short the cart is.
 */
export function describeOfferRejection(
  reason: string | undefined,
  context: { restrictions?: OfferRestrictionSummary; subtotal?: number } = {},
): OfferRejectionText {
  const { restrictions, subtotal } = context;

  switch (reason) {
    case 'code_required':
      return { message: 'کد تخفیف را وارد کنید.' };
    case 'not_found':
    case 'offer_not_found':
      return { message: 'چنین کد تخفیفی وجود ندارد. املای کد را بررسی کنید.' };
    case 'inactive':
      return { message: 'این کد تخفیف در حال حاضر غیرفعال است.' };
    case 'not_started':
      return {
        message: restrictions?.startsAt
          ? `این کد از تاریخ ${formatJalali(restrictions.startsAt)} فعال می‌شود.`
          : 'زمان استفاده از این کد تخفیف هنوز شروع نشده است.',
      };
    case 'expired':
      return {
        message: restrictions?.endsAt
          ? `مهلت استفاده از این کد در تاریخ ${formatJalali(restrictions.endsAt)} به پایان رسیده است.`
          : 'مهلت استفاده از این کد تخفیف تمام شده است.',
      };
    case 'usage_limit_reached':
      return { message: 'ظرفیت استفاده از این کد تخفیف تکمیل شده است.' };
    case 'user_required':
      return {
        message: 'این کد تخفیف شرایط اختصاصی دارد.',
        hint: 'برای بررسی آن ابتدا وارد حساب کاربری خود شوید.',
      };
    case 'user_not_allowed':
      return { message: 'این کد تخفیف برای حساب کاربری شما فعال نیست.' };
    case 'first_order_only':
      return { message: 'این کد تخفیف فقط برای اولین خرید شما در سایت قابل استفاده است.' };
    case 'cart_recovery_only':
      return { message: 'این کد تخفیف فقط برای بازیابی سبدهای ذخیره‌شده یا رهاشده فعال است.' };
    case 'per_user_limit_reached':
    case 'user_limit_reached':
      return {
        message:
          restrictions?.usageLimitPerUser && restrictions.usageLimitPerUser > 0
            ? `هر کاربر حداکثر ${formatCount(restrictions.usageLimitPerUser)} بار می‌تواند از این کد استفاده کند و سهم شما مصرف شده است.`
            : 'شما قبلاً از این کد تخفیف استفاده کرده‌اید.',
      };
    case 'no_eligible_lines':
      return {
        message: 'این کد فقط روی دسته‌ای از کالاها اعمال می‌شود.',
        hint: 'هیچ‌کدام از کالاهای سبد خرید شما مشمول این کد نیستند.',
      };
    case 'min_subtotal':
    case 'minimum_subtotal_not_met': {
      const minimum = restrictions?.minOrderSubtotal;
      if (!minimum) {
        return { message: 'حداقل مبلغ لازم برای اعمال این کد تخفیف رعایت نشده است.' };
      }
      const shortfall = typeof subtotal === 'number' ? Math.max(0, minimum - subtotal) : 0;
      return {
        message: `این کد فقط برای سفارش‌های بالای ${formatTomanFa(minimum)} فعال می‌شود.`,
        hint: shortfall
          ? `${formatTomanFa(shortfall)} دیگر به سبد خرید اضافه کنید تا این کد اعمال شود.`
          : undefined,
      };
    }
    case 'invalid_percentage_amount':
    case 'invalid_absolute_amount':
    case 'unsupported_type':
      return {
        message: 'تنظیمات این کد تخفیف کامل نیست.',
        hint: 'لطفاً با پشتیبانی تماس بگیرید.',
      };
    default:
      return { message: 'این کد تخفیف قابل استفاده نیست.' };
  }
}
