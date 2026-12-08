'use client';

import type { FieldErrors, UseFormReturn } from 'react-hook-form';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormDescription, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/hook-form';

import type { OfferFormValues } from '../save';

type OfferMethods = UseFormReturn<OfferFormValues>;
type OfferErrors = FieldErrors<OfferFormValues>;

const controlClass = 'h-11 rounded-lg';

function errorText(errors: OfferErrors, name: keyof OfferFormValues): string | undefined {
  const message = errors[name]?.message;
  return typeof message === 'string' ? message : undefined;
}

export function OfferBasicCard({
  methods,
  errors,
}: {
  methods: OfferMethods;
  errors: OfferErrors;
}) {
  const offerType = methods.watch('type');

  return (
    <Card className="shadow-none">
      <CardHeader className="border-b">
        <CardTitle>اطلاعات پایه</CardTitle>
        <CardDescription>نوع تخفیف را برای فروش روزمره یا کمپین مناسبتی مشخص کنید.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 pt-6 md:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="offer-code">کد کوپن</Label>
          <Input
            id="offer-code"
            {...methods.register('code')}
            className={controlClass}
            dir="ltr"
            placeholder="PADIRA-NOWRUZ"
            autoComplete="off"
          />
          <FormMessage>{errorText(errors, 'code')}</FormMessage>
        </div>
        <div className="space-y-2">
          <Label htmlFor="offer-type">نوع تخفیف</Label>
          <select
            id="offer-type"
            {...methods.register('type')}
            className={`${controlClass} w-full border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30`}
          >
            <option value="percentage">درصدی</option>
            <option value="absolute">مبلغ ثابت</option>
            <option value="transport">ارسال رایگان</option>
          </select>
          <FormMessage>{errorText(errors, 'type')}</FormMessage>
        </div>
        <div className="space-y-2">
          <Label htmlFor="offer-amount">
            {offerType === 'percentage' ? 'درصد تخفیف' : 'مبلغ (تومان)'}
          </Label>
          <Input
            id="offer-amount"
            {...methods.register('amount')}
            className={controlClass}
            disabled={offerType === 'transport'}
            inputMode="numeric"
            dir="ltr"
          />
          <FormMessage>{errorText(errors, 'amount')}</FormMessage>
        </div>
      </CardContent>
    </Card>
  );
}

export function OfferRestrictionsCard({
  methods,
  errors,
}: {
  methods: OfferMethods;
  errors: OfferErrors;
}) {
  return (
    <Card className="shadow-none">
      <CardHeader className="border-b">
        <CardTitle>محدودیت‌ها و زمان‌بندی</CardTitle>
        <CardDescription>قوانین استفاده از تخفیف را برای هر کمپین تنظیم کنید.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 pt-6 md:grid-cols-3">
        <div className="space-y-2">
          <Field.JalaliDate name="startsAt" label="تاریخ شروع" withTime fullWidth />
          <FormMessage>{errorText(errors, 'startsAt')}</FormMessage>
        </div>
        <div className="space-y-2">
          <Field.JalaliDate name="endsAt" label="تاریخ پایان" withTime fullWidth />
          <FormMessage>{errorText(errors, 'endsAt')}</FormMessage>
        </div>
        <label className="flex min-h-11 items-center gap-3 rounded-lg border bg-background px-3 text-sm font-semibold">
          <Switch {...methods.register('isActive')} aria-label="فعال بودن کوپن" />
          فعال
        </label>

        <NumericField
          id="offer-total-limit"
          label="محدودیت کل"
          placeholder="مثال: ۱۰۰"
          register={methods.register('usageLimitTotal')}
          error={errorText(errors, 'usageLimitTotal')}
        />
        <NumericField
          id="offer-user-limit"
          label="محدودیت هر کاربر"
          placeholder="مثال: ۱"
          register={methods.register('usageLimitPerUser')}
          error={errorText(errors, 'usageLimitPerUser')}
        />
        <NumericField
          id="offer-min-subtotal"
          label="حداقل مبلغ سفارش (تومان)"
          register={methods.register('minOrderSubtotal')}
          error={errorText(errors, 'minOrderSubtotal')}
        />

        <label className="flex items-center gap-3 rounded-lg border bg-background px-3 py-3 text-sm font-semibold">
          <Switch {...methods.register('firstOrderOnly')} aria-label="فقط اولین خرید" />
          فقط اولین خرید
        </label>
        <label className="flex items-center gap-3 rounded-lg border bg-background px-3 py-3 text-sm font-semibold">
          <Switch {...methods.register('cartRecoveryOnly')} aria-label="فقط بازیابی سبد" />
          فقط بازیابی سبد
        </label>
      </CardContent>
    </Card>
  );
}

function NumericField({
  id,
  label,
  placeholder,
  register,
  error,
}: {
  id: string;
  label: string;
  placeholder?: string;
  register: ReturnType<OfferMethods['register']>;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        {...register}
        className={controlClass}
        placeholder={placeholder}
        inputMode="numeric"
        dir="ltr"
      />
      <FormMessage>{error}</FormMessage>
    </div>
  );
}

export function OfferScopeCard({ methods }: { methods: OfferMethods }) {
  return (
    <Card className="shadow-none">
      <CardHeader className="border-b">
        <CardTitle>محدودسازی دامنهٔ استفاده</CardTitle>
        <CardDescription>
          شناسه‌ها را با فاصله، ویرگول یا هر کدام در یک خط وارد کنید؛ خالی گذاشتن یعنی بدون محدودیت.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 pt-6 md:grid-cols-3">
        <ScopeTextarea
          id="offer-product-types"
          label="شناسه نوع محصول‌های مجاز"
          register={methods.register('allowedProductTypeIds')}
        />
        <ScopeTextarea
          id="offer-categories"
          label="شناسه دسته‌های مجاز"
          register={methods.register('allowedCategoryIds')}
        />
        <ScopeTextarea
          id="offer-users"
          label="شناسه کاربران مجاز"
          register={methods.register('allowedUserIds')}
        />
        <FormDescription className="md:col-span-3">
          برای کمپین‌های مناسبتی بهتر است کد، تاریخ شروع و پایان و محدودیت هر کاربر را همیشه با هم
          مشخص کنید.
        </FormDescription>
      </CardContent>
    </Card>
  );
}

function ScopeTextarea({
  id,
  label,
  register,
}: {
  id: string;
  label: string;
  register: ReturnType<OfferMethods['register']>;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} {...register} className="min-h-28 rounded-lg" dir="ltr" />
    </div>
  );
}
