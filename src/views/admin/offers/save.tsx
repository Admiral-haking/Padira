'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { DateTime } from 'luxon';
import { toast } from 'sonner';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2, Save } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/hook-form';
import { apiFetch } from '@/utils/api';
import {
  OfferBasicCard,
  OfferRestrictionsCard,
  OfferScopeCard,
} from './components/offer-save-sections';

const offerFormSchema = z
  .object({
    code: z.string().trim().toUpperCase().min(3, 'کد کوپن باید حداقل ۳ کاراکتر باشد'),
    type: z.enum(['percentage', 'absolute', 'transport']),
    amount: z.string().optional(),
    startsAt: z.string().optional(),
    endsAt: z.string().optional(),
    usageLimitTotal: z.string().optional(),
    usageLimitPerUser: z.string().optional(),
    minOrderSubtotal: z.string().optional(),
    allowedProductTypeIds: z.string().optional(),
    allowedCategoryIds: z.string().optional(),
    allowedUserIds: z.string().optional(),
    firstOrderOnly: z.boolean().optional(),
    cartRecoveryOnly: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    const amountNumber =
      data.amount && data.amount.trim().length > 0 ? Number(data.amount) : undefined;
    if (data.type === 'percentage') {
      if (amountNumber === undefined) {
        ctx.addIssue({
          path: ['amount'],
          code: z.ZodIssueCode.custom,
          message: 'مقدار درصدی الزامی است',
        });
      } else if (Number.isNaN(amountNumber) || amountNumber <= 0 || amountNumber > 100) {
        ctx.addIssue({
          path: ['amount'],
          code: z.ZodIssueCode.custom,
          message: 'درصد باید بزرگ‌تر از ۰ و حداکثر ۱۰۰ باشد',
        });
      }
    }
    if (data.type === 'absolute') {
      if (amountNumber === undefined) {
        ctx.addIssue({
          path: ['amount'],
          code: z.ZodIssueCode.custom,
          message: 'مقدار مبلغ الزامی است',
        });
      } else if (!Number.isInteger(amountNumber) || amountNumber <= 0) {
        ctx.addIssue({
          path: ['amount'],
          code: z.ZodIssueCode.custom,
          message: 'مبلغ باید عدد صحیح مثبت باشد',
        });
      }
    }
    if (data.type === 'transport' && amountNumber !== undefined) {
      ctx.addIssue({
        path: ['amount'],
        code: z.ZodIssueCode.custom,
        message: 'برای ارسال رایگان مقدار نباید مشخص شود',
      });
    }

    const startsAt = data.startsAt ? DateTime.fromISO(data.startsAt) : null;
    const endsAt = data.endsAt ? DateTime.fromISO(data.endsAt) : null;
    if (startsAt && !startsAt.isValid) {
      ctx.addIssue({
        path: ['startsAt'],
        code: z.ZodIssueCode.custom,
        message: 'تاریخ شروع معتبر نیست',
      });
    }
    if (endsAt && !endsAt.isValid) {
      ctx.addIssue({
        path: ['endsAt'],
        code: z.ZodIssueCode.custom,
        message: 'تاریخ پایان معتبر نیست',
      });
    }
    if (startsAt && endsAt && startsAt > endsAt) {
      ctx.addIssue({
        path: ['endsAt'],
        code: z.ZodIssueCode.custom,
        message: 'تاریخ پایان باید بعد از شروع باشد',
      });
    }

    const total =
      data.usageLimitTotal && data.usageLimitTotal.trim().length > 0
        ? Number(data.usageLimitTotal)
        : undefined;
    const perUser =
      data.usageLimitPerUser && data.usageLimitPerUser.trim().length > 0
        ? Number(data.usageLimitPerUser)
        : undefined;
    if (perUser !== undefined && (Number.isNaN(perUser) || perUser < 0)) {
      ctx.addIssue({
        path: ['usageLimitPerUser'],
        code: z.ZodIssueCode.custom,
        message: 'مقدار باید عدد معتبر باشد',
      });
    }
    if (total !== undefined && (Number.isNaN(total) || total < 0)) {
      ctx.addIssue({
        path: ['usageLimitTotal'],
        code: z.ZodIssueCode.custom,
        message: 'مقدار باید عدد معتبر باشد',
      });
    }
    if (total != null && perUser != null && perUser > total) {
      ctx.addIssue({
        path: ['usageLimitPerUser'],
        code: z.ZodIssueCode.custom,
        message: 'محدودیت هر کاربر نمی‌تواند بیش از کل باشد',
      });
    }
  });

export type OfferFormValues = z.infer<typeof offerFormSchema>;

type OfferDTO = {
  id?: string;
  code: string;
  type: 'percentage' | 'absolute' | 'transport';
  amount?: number;
  startsAt?: string;
  endsAt?: string;
  usageLimitTotal?: number;
  usageLimitPerUser?: number;
  minOrderSubtotal?: number;
  allowedProductTypeIds?: string[];
  allowedCategoryIds?: string[];
  allowedUserIds?: string[];
  firstOrderOnly?: boolean;
  cartRecoveryOnly?: boolean;
  isActive?: boolean;
};

interface OfferSaveProps {
  defaultValues?: OfferDTO | null;
}

function buildDefaultValues(dto?: OfferDTO | null): OfferFormValues {
  return {
    code: dto?.code ?? '',
    type: dto?.type ?? 'percentage',
    amount: dto?.amount != null ? String(dto.amount) : '',
    startsAt: dto?.startsAt ?? '',
    endsAt: dto?.endsAt ?? '',
    usageLimitTotal: dto?.usageLimitTotal != null ? String(dto.usageLimitTotal) : '',
    usageLimitPerUser: dto?.usageLimitPerUser != null ? String(dto.usageLimitPerUser) : '',
    minOrderSubtotal: dto?.minOrderSubtotal != null ? String(dto.minOrderSubtotal) : '',
    allowedProductTypeIds: dto?.allowedProductTypeIds?.join('\n') ?? '',
    allowedCategoryIds: dto?.allowedCategoryIds?.join('\n') ?? '',
    allowedUserIds: dto?.allowedUserIds?.join('\n') ?? '',
    firstOrderOnly: dto?.firstOrderOnly ?? false,
    cartRecoveryOnly: dto?.cartRecoveryOnly ?? false,
    isActive: dto?.isActive ?? true,
  };
}

function toISOOrUndefined(value?: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const date = DateTime.fromISO(trimmed);
  return date.isValid ? (date.toISO() ?? undefined) : undefined;
}

function toNumberOrUndefined(value?: string): number | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function toIdList(value?: string): string[] | undefined {
  const list = String(value ?? '')
    .split(/[\s,،]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  return list.length > 0 ? list : undefined;
}

export default function OfferSaveView({ defaultValues = null }: OfferSaveProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const isEditing = Boolean(defaultValues?.id);

  const methods = useForm<OfferFormValues>({
    resolver: zodResolver(offerFormSchema),
    defaultValues: buildDefaultValues(defaultValues ?? undefined),
  });

  const {
    handleSubmit,
    reset,
    formState: { isSubmitting, errors },
  } = methods;

  useEffect(() => {
    reset(buildDefaultValues(defaultValues ?? undefined));
    setFormError(null);
  }, [defaultValues, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    const payload = {
      code: values.code.trim().toUpperCase(),
      type: values.type,
      amount: toNumberOrUndefined(values.amount),
      startsAt: toISOOrUndefined(values.startsAt),
      endsAt: toISOOrUndefined(values.endsAt),
      usageLimitTotal: toNumberOrUndefined(values.usageLimitTotal),
      usageLimitPerUser: toNumberOrUndefined(values.usageLimitPerUser),
      minOrderSubtotal: toNumberOrUndefined(values.minOrderSubtotal),
      allowedProductTypeIds: toIdList(values.allowedProductTypeIds),
      allowedCategoryIds: toIdList(values.allowedCategoryIds),
      allowedUserIds: toIdList(values.allowedUserIds),
      firstOrderOnly: values.firstOrderOnly ?? false,
      cartRecoveryOnly: values.cartRecoveryOnly ?? false,
      isActive: values.isActive ?? true,
    };

    if (values.type === 'transport') delete payload.amount;

    const url = isEditing ? `/api/offers/${defaultValues?.id}` : '/api/offers';
    const method = isEditing ? 'PATCH' : 'POST';

    try {
      await apiFetch(url, { method, data: payload }, 'ذخیره کوپن با خطا مواجه شد');
      toast.success(isEditing ? 'کوپن به‌روزرسانی شد.' : 'کوپن جدید ایجاد شد.');
      router.push('/admin/offers');
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ذخیره کوپن با خطا مواجه شد';
      setFormError(message);
      toast.error(message);
    }
  });

  return (
    <Form methods={methods} onSubmit={onSubmit}>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <Button asChild variant="ghost" size="sm" className="mb-2 -ms-3">
              <Link href="/admin/offers">
                <ArrowRight className="size-4" aria-hidden />
                بازگشت به تخفیف‌ها
              </Link>
            </Button>
            <p className="text-sm font-semibold text-muted-foreground">فروش روزمره و مناسبتی</p>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {isEditing ? 'ویرایش کوپن' : 'کوپن جدید'}
            </h1>
          </div>
          <Button type="submit" disabled={isSubmitting} className="shrink-0">
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Save className="size-4" aria-hidden />
            )}
            ذخیره
          </Button>
        </header>

        {formError ? (
          <Alert className="mb-5 border-destructive/30 bg-destructive/10 text-destructive">
            {formError}
          </Alert>
        ) : null}

        <div className="space-y-5">
          <OfferBasicCard methods={methods} errors={errors} />
          <OfferRestrictionsCard methods={methods} errors={errors} />
          <OfferScopeCard methods={methods} />
        </div>
      </main>
    </Form>
  );
}
