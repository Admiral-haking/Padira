'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LoaderCircle, RotateCcw, Save } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useFormContext } from 'react-hook-form';
import { toast } from 'sonner';
import { Form } from '@/components/hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useSiteInfo } from '@/hooks/admin/site-settings/hooks';
import { useAuth } from '@/auth/auth-context';
import { userHasPermission } from '@/auth/permissions';
import AddressesField from './components/addresses-field';
import PhonesField from './components/phones-field';
import SocialsField from './components/socials-field';
import HotLinksField from './components/hot-links-field';
import LogoField from './components/logo-field';
import { SiteInfoSwitch, SiteInfoTextField } from './components/site-info-control';
import { formSchema, type SiteInfoFormValues } from './site-info-form-schema';

export type { SiteInfoFormValues } from './site-info-form-schema';

const EMPTY_VALUES: SiteInfoFormValues = {
  appName: '',
  description: '',
  bio: '',
  blogTitle: '',
  blogSubtitle: '',
  addresses: [],
  phones: [],
  socials: [],
  hotLinks: [],
  logo: null,
  videoBackground: '',
  homeBannerEnabled: true,
  homeBannerImageUrl: '',
  homeBannerHref: '',
  homeBannerAlt: '',
  topPromoEnabled: true,
  topPromoImageUrl: '',
  topPromoMobileImageUrl: '',
  topPromoHref: '',
  topPromoAlt: '',
  topPromoText1: 'ارسال رایگان برای خریدهای منتخب پادیرا',
  topPromoText2: 'ضمانت اصالت کالا و بازگشت آسان',
  topPromoText3: 'تخفیف‌های تازه هر روز در پادیرا',
  topPromoTextStyle: 'fade',
  topPromoBackground: 'linear-gradient(90deg, #8F1D1D, #B83232)',
  enamad: '',
  enamadLink: '',
  enamadLogoUrl: '',
  zarinLink: '',
};

function toFormValues(data: ReturnType<typeof useSiteInfo>['data']): SiteInfoFormValues {
  if (!data) {
    return EMPTY_VALUES;
  }

  const customData = (data.customData ?? {}) as Record<string, unknown>;
  const rawHotLinks = customData['hotLinks'];
  const hotLinksRaw = Array.isArray(rawHotLinks) ? (rawHotLinks as unknown[]) : [];
  const hotLinks = hotLinksRaw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .map((item) => ({
      title: typeof item.title === 'string' ? item.title : '',
      href: typeof item.href === 'string' ? item.href : '',
      imageId: typeof item.imageId === 'string' ? item.imageId : '',
    }));

  const blogRaw = customData['blog'];
  let blogTitle = '';
  let blogSubtitle = '';
  if (blogRaw && typeof blogRaw === 'object') {
    const blogData = blogRaw as Record<string, unknown>;
    blogTitle = typeof blogData['title'] === 'string' ? (blogData['title'] as string) : '';
    blogSubtitle = typeof blogData['subtitle'] === 'string' ? (blogData['subtitle'] as string) : '';
  }
  const videoBackground =
    typeof customData['videoBackground'] === 'string'
      ? (customData['videoBackground'] as string)
      : '';
  // Mirror the home banner's own gate: anything other than an explicit `false`
  // counts as enabled.
  const homeBannerEnabled = customData['homeBannerEnabled'] !== false;
  const homeBannerImageUrl =
    typeof customData['homeBannerImageUrl'] === 'string'
      ? (customData['homeBannerImageUrl'] as string)
      : '';
  const homeBannerHref =
    typeof customData['homeBannerHref'] === 'string'
      ? (customData['homeBannerHref'] as string)
      : '';
  const homeBannerAlt =
    typeof customData['homeBannerAlt'] === 'string' ? (customData['homeBannerAlt'] as string) : '';
  // Same gate as the home banner: only an explicit `false` turns the strip off.
  const topPromoEnabled = customData['topPromoEnabled'] !== false;
  const readString = (key: string) =>
    typeof customData[key] === 'string' ? (customData[key] as string) : '';
  const topPromoImageUrl = readString('topPromoImageUrl');
  const topPromoMobileImageUrl = readString('topPromoMobileImageUrl');
  const topPromoHref = readString('topPromoHref');
  const topPromoAlt = readString('topPromoAlt');
  const topPromoText1 = readString('topPromoText1') || EMPTY_VALUES.topPromoText1;
  const topPromoText2 = readString('topPromoText2') || EMPTY_VALUES.topPromoText2;
  const topPromoText3 = readString('topPromoText3') || EMPTY_VALUES.topPromoText3;
  const rawPromoTextStyle = readString('topPromoTextStyle');
  const topPromoTextStyle = ['fade', 'slide', 'ticker'].includes(rawPromoTextStyle)
    ? (rawPromoTextStyle as SiteInfoFormValues['topPromoTextStyle'])
    : 'fade';
  const topPromoBackground =
    readString('topPromoBackground') || 'linear-gradient(90deg, #8F1D1D, #B83232)';

  return {
    appName: data.appName ?? '',
    description: data.description ?? '',
    bio: data.bio ?? '',
    blogTitle,
    blogSubtitle,
    addresses:
      data.addresses?.map((item) => ({ label: item.label ?? '', address: item.address })) ?? [],
    phones: data.phones?.map((item) => ({ label: item.label ?? '', number: item.number })) ?? [],
    socials: data.socials?.map((item) => ({ platform: item.platform, url: item.url })) ?? [],
    hotLinks,
    logo: data.logo
      ? {
          originalId: String(data.logo.originalId),
          mobileId: data.logo.mobileId ? String(data.logo.mobileId) : String(data.logo.originalId),
          thumbId: data.logo.thumbId ? String(data.logo.thumbId) : String(data.logo.originalId),
          groupId: String(data.logo.groupId),
        }
      : null,
    videoBackground,
    homeBannerEnabled,
    homeBannerImageUrl,
    homeBannerHref,
    homeBannerAlt,
    topPromoEnabled,
    topPromoImageUrl,
    topPromoMobileImageUrl,
    topPromoHref,
    topPromoAlt,
    topPromoText1,
    topPromoText2,
    topPromoText3,
    topPromoTextStyle,
    topPromoBackground,
    enamad: customData['enamad'] as string,
    zarinLink: customData['zarinLink'] as string,
    enamadLink: customData['enamadLink'] as string,
    enamadLogoUrl: customData['enamadLogoUrl'] as string,
  };
}

function buildPayload(
  values: SiteInfoFormValues,
  previousCustomData: Record<string, unknown> | null | undefined,
) {
  const payload: Record<string, unknown> = {
    appName: values.appName.trim(),
  };

  if (values.description?.trim()) {
    payload.description = values.description.trim();
  } else {
    payload.description = undefined;
  }

  if (values.bio?.trim()) {
    payload.bio = values.bio.trim();
  } else {
    payload.bio = undefined;
  }

  const addresses = values.addresses
    .map((item) => ({
      label: item.label?.trim() ? item.label.trim() : undefined,
      address: item.address.trim(),
    }))
    .filter((item) => item.address.length > 0);

  payload.addresses = addresses;

  const phones = values.phones
    .map((item) => ({
      label: item.label?.trim() ? item.label.trim() : undefined,
      number: item.number.trim(),
    }))
    .filter((item) => item.number.length > 0);

  payload.phones = phones;

  const socials = values.socials
    .map((item) => ({
      platform: item.platform.trim(),
      url: item.url.trim(),
    }))
    .filter((item) => item.platform.length > 0 && item.url.length > 0);

  payload.socials = socials;

  const processedHotLinks = values.hotLinks.map((item) => ({
    title: item.title.trim(),
    href: item.href.trim(),
    imageId: item.imageId.trim(),
  }));

  const baseCustomData = { ...(previousCustomData ?? {}) };

  const blogTitle = typeof values.blogTitle === 'string' ? values.blogTitle.trim() : '';
  const blogSubtitle = typeof values.blogSubtitle === 'string' ? values.blogSubtitle.trim() : '';

  if (blogTitle || blogSubtitle) {
    baseCustomData['blog'] = {
      ...(blogTitle ? { title: blogTitle } : {}),
      ...(blogSubtitle ? { subtitle: blogSubtitle } : {}),
    };
  } else {
    delete baseCustomData['blog'];
  }

  if (processedHotLinks.length) {
    baseCustomData['hotLinks'] = processedHotLinks;
  } else {
    delete baseCustomData['hotLinks'];
  }

  const videoBackground =
    typeof values.videoBackground === 'string' ? values.videoBackground.trim() : '';
  if (videoBackground) {
    baseCustomData.videoBackground = videoBackground;
  } else {
    delete baseCustomData.videoBackground;
  }

  // Persist enabled explicitly so turning the banner off writes `false` (the
  // home banner treats anything !== false as on).
  baseCustomData.homeBannerEnabled = values.homeBannerEnabled !== false;

  const homeBannerImageUrl =
    typeof values.homeBannerImageUrl === 'string' ? values.homeBannerImageUrl.trim() : '';
  if (homeBannerImageUrl) {
    baseCustomData.homeBannerImageUrl = homeBannerImageUrl;
  } else {
    delete baseCustomData.homeBannerImageUrl;
  }

  const homeBannerHref =
    typeof values.homeBannerHref === 'string' ? values.homeBannerHref.trim() : '';
  if (homeBannerHref) {
    baseCustomData.homeBannerHref = homeBannerHref;
  } else {
    delete baseCustomData.homeBannerHref;
  }

  const homeBannerAlt = typeof values.homeBannerAlt === 'string' ? values.homeBannerAlt.trim() : '';
  if (homeBannerAlt) {
    baseCustomData.homeBannerAlt = homeBannerAlt;
  } else {
    delete baseCustomData.homeBannerAlt;
  }

  // Same explicit-false rule as the home banner above.
  baseCustomData.topPromoEnabled = values.topPromoEnabled !== false;

  (
    [
      'topPromoImageUrl',
      'topPromoMobileImageUrl',
      'topPromoHref',
      'topPromoAlt',
      'topPromoText1',
      'topPromoText2',
      'topPromoText3',
      'topPromoTextStyle',
      'topPromoBackground',
    ] as const
  ).forEach((key) => {
    const raw = typeof values[key] === 'string' ? (values[key] as string).trim() : '';
    if (raw) {
      baseCustomData[key] = raw;
    } else {
      delete baseCustomData[key];
    }
  });

  if (values.zarinLink) {
    baseCustomData.zarinLink = values.zarinLink;
  }
  if (values.enamad) {
    baseCustomData.enamad = values.enamad;
  }
  if (values.enamadLink) {
    baseCustomData.enamadLink = values.enamadLink;
  }
  if (values.enamadLogoUrl) {
    baseCustomData.enamadLogoUrl = values.enamadLogoUrl.trim();
  } else {
    delete baseCustomData.enamadLogoUrl;
  }

  if (Object.keys(baseCustomData).length > 0) {
    payload.customData = baseCustomData;
  } else {
    payload.customData = undefined;
  }

  if (values.logo === null) {
    payload.logo = null;
  } else if (values.logo) {
    payload.logo = values.logo;
  } else {
    payload.logo = undefined;
  }

  return payload;
}

function BasicInfoFields({ disabled }: { disabled: boolean }) {
  return (
    <section aria-labelledby="site-info-basic-title" className="space-y-4">
      <div>
        <h2 id="site-info-basic-title" className="text-base font-bold">
          هویت و اطلاعات فروشگاه
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          اطلاعاتی که در عنوان و بخش‌های معرفی پادیرا نمایش داده می‌شود.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <SiteInfoTextField
          name="appName"
          label="نام فروشگاه"
          placeholder="پادیرا"
          disabled={disabled}
        />
        <SiteInfoTextField
          name="description"
          label="معرفی کوتاه"
          multiline
          minRows={2}
          disabled={disabled}
        />
        <div className="md:col-span-2">
          <SiteInfoTextField
            name="bio"
            label="دربارهٔ پادیرا"
            multiline
            minRows={3}
            disabled={disabled}
          />
        </div>
        <SiteInfoTextField name="enamad" label="کد اعتبارسنجی اینماد" disabled={disabled} />
        <SiteInfoTextField name="enamadLink" label="پیوند اینماد" dir="ltr" disabled={disabled} />
        <SiteInfoTextField
          name="enamadLogoUrl"
          label="نشانی تصویر اینماد"
          dir="ltr"
          disabled={disabled}
        />
        <SiteInfoTextField name="zarinLink" label="پیوند زرین‌پال" dir="ltr" disabled={disabled} />
      </div>
    </section>
  );
}

function BlogSettingsFields({ disabled }: { disabled: boolean }) {
  return (
    <section aria-labelledby="site-info-blog-title" className="space-y-4">
      <div>
        <h2 id="site-info-blog-title" className="text-base font-bold">
          معرفی مجلهٔ قنادی
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          عنوان و زیرعنوان بالای بخش آموزش و راهنمای خرید.
        </p>
      </div>
      <SiteInfoTextField
        name="blogTitle"
        label="عنوان مجله"
        placeholder="راهنمای شیرین دنیای قنادی"
        disabled={disabled}
      />
      <SiteInfoTextField
        name="blogSubtitle"
        label="زیرعنوان مجله"
        multiline
        minRows={2}
        placeholder="نکته‌ها و راهنماهایی برای انتخاب مواد اولیه و ابزارهای شیرینی‌پزی."
        helperText="اگر این فیلد خالی باشد، متن پیش‌فرض سایت نمایش داده می‌شود."
        disabled={disabled}
      />
    </section>
  );
}

function HomeBannerFields({ disabled }: { disabled: boolean }) {
  return (
    <section aria-labelledby="site-info-home-banner-title" className="space-y-4">
      <div>
        <h2 id="site-info-home-banner-title" className="text-base font-bold">
          بنر صفحهٔ اصلی
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          برای معرفی ابزارها، مواد اولیه یا پیشنهادهای مناسبتی.
        </p>
      </div>
      <Alert className="border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
        اگر در بخش «اسلایدها» بنری با جایگاه «بنر میانی صفحهٔ خانه» ثبت شود، همان بنر نمایش داده
        می‌شود.
      </Alert>
      <SiteInfoSwitch name="homeBannerEnabled" label="نمایش بنر صفحهٔ اصلی" disabled={disabled} />
      <SiteInfoTextField
        name="homeBannerImageUrl"
        label="تصویر بنر"
        placeholder="نشانی تصویر یا شناسهٔ رسانه"
        helperText="نشانی کامل تصویر یا شناسهٔ ۲۴ کاراکتری رسانه را وارد کنید."
        dir="ltr"
        disabled={disabled}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <SiteInfoTextField
          name="homeBannerHref"
          label="پیوند بنر"
          placeholder="/store"
          dir="ltr"
          disabled={disabled}
        />
        <SiteInfoTextField
          name="homeBannerAlt"
          label="متن جایگزین تصویر"
          placeholder="توضیح کوتاه تصویر بنر"
          disabled={disabled}
        />
      </div>
    </section>
  );
}

function TopPromoFields({ disabled }: { disabled: boolean }) {
  const { watch } = useFormContext<SiteInfoFormValues>();
  const [message1, message2, message3, textStyle, background] = watch([
    'topPromoText1',
    'topPromoText2',
    'topPromoText3',
    'topPromoTextStyle',
    'topPromoBackground',
  ]);
  const messages = [message1, message2, message3].filter((message): message is string =>
    Boolean(message?.trim()),
  );
  const previewText =
    textStyle === 'ticker' ? messages.join('   •   ') : (messages[0] ?? 'پیام نوار اطلاع‌رسانی');
  const safeBackground =
    background &&
    !/url\s*\(|[;{}]/i.test(background) &&
    /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|linear-gradient\()/i.test(background.trim())
      ? background.trim()
      : 'linear-gradient(90deg, #8F1D1D, #B83232)';

  return (
    <section aria-labelledby="site-info-promo-title" className="space-y-4">
      <div>
        <h2 id="site-info-promo-title" className="text-base font-bold">
          نوار اطلاع‌رسانی بالای سایت
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          پیام‌های کوتاه برای ارسال، ضمانت کالا و پیشنهادهای روزانه یا مناسبتی.
        </p>
      </div>
      <Alert className="border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
        اگر در بخش «اسلایدها» نوار تصویری ثبت شود، تصویرهای این قسمت نادیده گرفته می‌شوند. این
        تنظیمات برای حفظ سازگاری داده‌های موجود نگه داشته شده‌اند.
      </Alert>
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">پیش‌نمایش پیام</p>
        <div
          aria-label="پیش‌نمایش نوار اطلاع‌رسانی"
          className="flex h-10 items-center justify-center overflow-hidden rounded-lg px-4 text-white md:h-[60px]"
          style={{ background: safeBackground }}
        >
          <span
            title={previewText}
            className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-xs font-bold sm:text-sm"
          >
            {previewText}
          </span>
        </div>
      </div>
      <SiteInfoSwitch name="topPromoEnabled" label="نمایش نوار اطلاع‌رسانی" disabled={disabled} />
      <div className="grid gap-4 md:grid-cols-2">
        <SiteInfoTextField
          name="topPromoImageUrl"
          label="تصویر نوار (رایانه)"
          placeholder="نشانی تصویر یا شناسهٔ رسانه"
          helperText="ابعاد پیشنهادی: ۲۸۸۰ × ۱۲۰ پیکسل."
          dir="ltr"
          disabled={disabled}
        />
        <SiteInfoTextField
          name="topPromoMobileImageUrl"
          label="تصویر نوار (موبایل)"
          placeholder="اختیاری"
          helperText="ابعاد پیشنهادی: ۱۰۸۰ × ۱۰۰ پیکسل."
          dir="ltr"
          disabled={disabled}
        />
        <SiteInfoTextField
          name="topPromoHref"
          label="پیوند نوار"
          placeholder="/store"
          dir="ltr"
          disabled={disabled}
        />
        <SiteInfoTextField
          name="topPromoAlt"
          label="متن جایگزین تصویر"
          placeholder="توضیح کوتاه کمپین"
          disabled={disabled}
        />
      </div>
      <div className="space-y-4 border-t pt-4">
        <h3 className="text-sm font-bold">پیام‌های متنی پیش‌فرض</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <SiteInfoTextField name="topPromoText1" label="پیام اول" disabled={disabled} />
          <SiteInfoTextField name="topPromoText2" label="پیام دوم" disabled={disabled} />
          <SiteInfoTextField name="topPromoText3" label="پیام سوم" disabled={disabled} />
          <SiteInfoTextField
            name="topPromoTextStyle"
            label="شیوهٔ نمایش پیام‌ها"
            helperText="محو: تعویض نرم؛ اسلاید: حرکت عمودی؛ نواری: حرکت افقی."
            options={[
              { value: 'fade', label: 'محو نرم' },
              { value: 'slide', label: 'اسلاید عمودی' },
              { value: 'ticker', label: 'نوار متحرک' },
            ]}
            disabled={disabled}
          />
        </div>
        <SiteInfoTextField
          name="topPromoBackground"
          label="پس‌زمینهٔ نوار"
          placeholder="#8F1D1D یا linear-gradient(90deg, #8F1D1D, #B83232)"
          helperText="رنگ HEX، RGB یا گرادیان CSS وارد کنید."
          dir="ltr"
          disabled={disabled}
        />
      </div>
    </section>
  );
}

export default function SiteInfoForm() {
  const { data, loading, error, refresh } = useSiteInfo();
  const { user } = useAuth();
  const canEdit = userHasPermission(user, 'users:write');
  const hasDataLoadedRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const initialCustomData = useMemo(() => data?.customData ?? {}, [data]);

  const methods = useForm<any>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_VALUES,
    mode: 'onBlur',
  });

  const initialValues = useMemo(() => toFormValues(data), [data]);

  useEffect(() => {
    if (!loading) {
      methods.reset(initialValues);
      hasDataLoadedRef.current = true;
    }
  }, [initialValues, loading, methods]);

  const handleSubmit = methods.handleSubmit(async (values) => {
    if (!canEdit) {
      toast.warning('شما مجوز ویرایش این بخش را ندارید.');
      return;
    }

    setSaving(true);
    try {
      const response = await axiosRequest('/api/settings/site-info', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(values, initialCustomData)),
      });

      if (!response.ok) {
        const message = (await response.text().catch(() => '')) || response.statusText;
        throw new Error(message || 'خطا در ذخیره اطلاعات');
      }

      toast.success('تغییرات با موفقیت ذخیره شد.');
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ذخیره اطلاعات با خطا مواجه شد');
    } finally {
      setSaving(false);
    }
  });

  const handleReset = () => {
    methods.reset(initialValues);
  };
  const fieldsDisabled = saving || !canEdit;

  if (loading && !hasDataLoadedRef.current) {
    return (
      <Card className="rounded-2xl">
        <CardHeader>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="space-y-5">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-2/3" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden rounded-2xl">
      <CardHeader className="border-b bg-muted/20 px-5 py-5 sm:px-6">
        <CardTitle className="text-lg">تنظیمات فروشگاه</CardTitle>
        <CardDescription>اطلاعات برند و محتوای نمایشی فروشگاه قنادی پادیرا</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 px-4 py-5 sm:px-6 sm:py-6">
        {error ? (
          <Alert
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-destructive/30 bg-destructive/10 text-destructive"
          >
            <span>{error}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => refresh()}>
              تلاش دوباره
            </Button>
          </Alert>
        ) : null}

        {!canEdit ? (
          <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            دسترسی شما فقط برای مشاهده است. برای ویرایش با مدیر سیستم هماهنگ شوید.
          </Alert>
        ) : null}

        <Form methods={methods as any} onSubmit={handleSubmit} className="space-y-8">
          <LogoField disabled={fieldsDisabled} />
          <BasicInfoFields disabled={fieldsDisabled} />
          <BlogSettingsFields disabled={fieldsDisabled} />
          <AddressesField disabled={fieldsDisabled} />
          <PhonesField disabled={fieldsDisabled} />
          <SocialsField disabled={fieldsDisabled} />
          <HotLinksField disabled={fieldsDisabled} />
          <section aria-labelledby="site-info-video-title" className="space-y-4">
            <div>
              <h2 id="site-info-video-title" className="text-base font-bold">
                پس‌زمینهٔ ویدئویی
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                در صورت استفاده، نشانی فایل ویدئو را وارد کنید.
              </p>
            </div>
            <SiteInfoTextField
              name="videoBackground"
              label="نشانی ویدئو"
              placeholder="https://example.com/background-video.mp4"
              dir="ltr"
              disabled={fieldsDisabled}
            />
          </section>
          <HomeBannerFields disabled={fieldsDisabled} />
          <TopPromoFields disabled={fieldsDisabled} />

          <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap gap-2 border-t bg-background/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6">
            <Button type="submit" disabled={saving || !canEdit} className="min-h-11">
              {saving ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {saving ? 'در حال ذخیره…' : 'ذخیرهٔ تغییرات'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              disabled={saving}
              className="min-h-11"
            >
              <RotateCcw aria-hidden="true" /> بازنشانی
            </Button>
          </div>
        </Form>
      </CardContent>
    </Card>
  );
}
