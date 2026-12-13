'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import axios from 'axios';
import { ChevronDown, LoaderCircle, Save } from 'lucide-react';
import { Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { toast } from 'sonner';
import type { AuthUser } from '@/auth';
import { Form } from '@/components/hook-form';
import { RHFUploadAvatar } from '@/components/hook-form';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PROVINCES } from '@/data/provinces';
import { CITIES } from '@/data/cities';
import type { AvatarVariantIds } from '@/types';

interface ProfileFormProps {
  user: AuthUser;
  onSuccess: (nextUser: AuthUser) => void;
}

const avatarSchema = z.object({
  originalId: z.string(),
  mobileId: z.string(),
  thumbId: z.string(),
  groupId: z.string(),
});

const optionalTextField = (label: string, max = 100) =>
  z.string().trim().max(max, `${label} حداکثر ${max} کاراکتر باشد`).optional().or(z.literal(''));

const profileSchema = z.object({
  fname: optionalTextField('نام'),
  lname: optionalTextField('نام خانوادگی'),
  age: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d+$/.test(value), 'سن فقط باید شامل اعداد باشد')
    .refine(
      (value) => value === '' || (Number(value) >= 0 && Number(value) <= 120),
      'سن باید بین ۰ تا ۱۲۰ باشد',
    ),
  state: optionalTextField('استان'),
  city: optionalTextField('شهر'),
  address: optionalTextField('آدرس', 255),
  smsMarketingConsent: z.boolean().default(false),
  avatar: avatarSchema.optional().nullable(),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

function buildDefaultValues(user: AuthUser): ProfileFormValues {
  return {
    fname: user.fname ?? '',
    lname: user.lname ?? '',
    age: user.age != null ? String(user.age) : '',
    state: user.state ?? '',
    city: user.city ?? '',
    address: user.address ?? '',
    smsMarketingConsent: Boolean(user.smsMarketingConsent),
    avatar: user.avatar ?? null,
  };
}

function sanitizePayload(
  values: ProfileFormValues,
  currentAvatar: AvatarVariantIds | undefined | null,
  currentSmsMarketingConsent: boolean,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  const setIfFilled = (key: keyof ProfileFormValues, max?: number) => {
    const value = values[key];
    if (typeof value !== 'string') {
      return;
    }
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }
    payload[key] = max ? trimmed.slice(0, max) : trimmed;
  };

  setIfFilled('fname', 100);
  setIfFilled('lname', 100);
  setIfFilled('state', 100);
  setIfFilled('city', 100);
  setIfFilled('address', 255);
  if (values.smsMarketingConsent !== currentSmsMarketingConsent) {
    payload.smsMarketingConsent = values.smsMarketingConsent;
  }

  if (values.age.trim()) {
    payload.age = Number(values.age.trim());
  }

  if (values.avatar) {
    const avatarChanged =
      !currentAvatar ||
      currentAvatar.originalId !== values.avatar.originalId ||
      currentAvatar.mobileId !== values.avatar.mobileId ||
      currentAvatar.thumbId !== values.avatar.thumbId ||
      currentAvatar.groupId !== values.avatar.groupId;

    if (avatarChanged) {
      payload.avatar = values.avatar;
    }
  }

  return payload;
}

function ProfileTextField({
  name,
  label,
  control,
  multiline = false,
}: {
  name: 'fname' | 'lname' | 'address';
  label: string;
  control: any;
  multiline?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => (
        <div className="space-y-2">
          <Label htmlFor={id}>{label}</Label>
          {multiline ? (
            <Textarea
              {...field}
              id={id}
              value={field.value ?? ''}
              rows={3}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              className="min-h-[88px]"
            />
          ) : (
            <Input
              {...field}
              id={id}
              value={field.value ?? ''}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
            />
          )}
          {error ? (
            <p id={errorId} className="text-sm text-destructive">
              {error.message}
            </p>
          ) : null}
        </div>
      )}
    />
  );
}

function ProfileOptionField({
  name,
  label,
  options,
  placeholder,
  control,
  disabled = false,
}: {
  name: 'state' | 'city';
  label: string;
  options: string[];
  placeholder: string;
  control: any;
  disabled?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => (
        <div className="space-y-2">
          <Label htmlFor={id}>{label}</Label>
          <div className="relative">
            <select
              {...field}
              id={id}
              value={field.value ?? ''}
              disabled={disabled}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              className="flex h-11 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pe-9 text-sm text-foreground shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">{placeholder}</option>
              {options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              size={16}
              className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
          </div>
          {error ? (
            <p id={errorId} className="text-sm text-destructive">
              {error.message}
            </p>
          ) : null}
        </div>
      )}
    />
  );
}

export function ProfileForm({ user, onSuccess }: ProfileFormProps) {
  const [formError, setFormError] = useState<string | null>(null);

  const methods = useForm<any>({
    resolver: zodResolver(profileSchema),
    defaultValues: buildDefaultValues(user),
  });

  const {
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { isSubmitting },
  } = methods;

  useEffect(() => {
    reset(buildDefaultValues(user));
    setFormError(null);
  }, [user, reset]);

  const stateValue = useWatch({ control, name: 'state' });
  const cityValue = useWatch({ control, name: 'city' });

  const provinceNames = useMemo(() => PROVINCES.map((province) => province.name), []);

  const cityOptions = useMemo(() => {
    const province = PROVINCES.find((item) => item.name === stateValue);
    if (!province) {
      return [] as string[];
    }
    return CITIES.filter((city) => city.province_id === province.id).map((city) => city.name);
  }, [stateValue]);

  useEffect(() => {
    if (!stateValue) {
      if (cityValue) {
        setValue('city', '', { shouldValidate: true });
      }
      return;
    }

    const province = PROVINCES.find((item) => item.name === stateValue);
    if (!province) {
      setValue('city', '', { shouldValidate: true });
      return;
    }

    const exists = CITIES.some(
      (city) => city.name === cityValue && city.province_id === province.id,
    );
    if (!exists && cityValue) {
      setValue('city', '', { shouldValidate: true });
    }
  }, [stateValue, cityValue, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    const payload = sanitizePayload(values, user.avatar ?? null, Boolean(user.smsMarketingConsent));

    if (Object.keys(payload).length === 0) {
      toast.info('تغییری برای ذخیره وجود ندارد.');
      return;
    }

    try {
      let data: { user: AuthUser };
      try {
        const response = await axios.patch('/api/me', payload, { withCredentials: true });
        data = response.data as { user: AuthUser };
      } catch (err) {
        if (axios.isAxiosError(err)) {
          const message =
            (err.response?.data as { error?: string } | undefined)?.error ??
            err.response?.statusText ??
            'خطایی رخ داد';
          setFormError(message);
          toast.error(message);
          return;
        }
        throw err;
      }

      onSuccess(data.user);
      reset(buildDefaultValues(data.user));
      toast.success('اطلاعات با موفقیت ذخیره شد.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطایی رخ داد';
      setFormError(message);
      toast.error(message);
    }
  });

  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="profile" className="rounded-xl border border-border bg-background px-3">
        <AccordionTrigger className="py-3 text-sm hover:no-underline">
          ویرایش پروفایل
        </AccordionTrigger>
        <AccordionContent className="pb-3">
          <Form methods={methods} onSubmit={onSubmit}>
            <div className="space-y-4">
              {formError ? (
                <Alert
                  role="alert"
                  className="border-destructive/30 bg-destructive/5 text-destructive"
                >
                  {formError}
                </Alert>
              ) : null}

              <RHFUploadAvatar name="avatar" label="تصویر پروفایل" />

              <div className="space-y-4">
                <ProfileTextField name="fname" label="نام" control={control} />
                <ProfileTextField name="lname" label="نام خانوادگی" control={control} />
                <ProfileOptionField
                  name="state"
                  label="استان"
                  options={provinceNames}
                  placeholder="انتخاب استان"
                  control={control}
                />
                <ProfileOptionField
                  name="city"
                  label="شهر"
                  options={cityOptions}
                  placeholder="انتخاب شهر"
                  control={control}
                  disabled={!stateValue}
                />
                <ProfileTextField name="address" label="آدرس" control={control} multiline />
              </div>

              <Controller
                name="smsMarketingConsent"
                control={control}
                render={({ field }) => (
                  <label className="flex cursor-pointer items-start gap-2 text-sm leading-6">
                    <Checkbox
                      ref={field.ref}
                      name={field.name}
                      checked={Boolean(field.value)}
                      onBlur={field.onBlur}
                      onChange={(event) => field.onChange(event.target.checked)}
                      className="mt-1 shrink-0"
                    />
                    <span>مایلم پیامک‌های اطلاع‌رسانی و پیشنهادهای فروشگاه را دریافت کنم.</span>
                  </label>
                )}
              />

              <Button type="submit" disabled={isSubmitting} className="gap-2">
                {isSubmitting ? (
                  <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Save size={17} aria-hidden="true" />
                )}
                {isSubmitting ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
              </Button>
            </div>
          </Form>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export default ProfileForm;
