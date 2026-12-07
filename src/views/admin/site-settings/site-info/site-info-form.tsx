'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  CircularProgress,
  Divider,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useFormContext } from 'react-hook-form';
import { toast } from 'sonner';
import { Form, RHFSwitch, RHFTextField } from '@/components/hook-form';
import { useSiteInfo } from '@/hooks/admin/site-settings/hooks';
import { useAuth } from '@/auth/auth-context';
import { userHasPermission } from '@/auth/permissions';
import AddressesField from './components/addresses-field';
import PhonesField from './components/phones-field';
import SocialsField from './components/socials-field';
import HotLinksField from './components/hot-links-field';
import LogoField from './components/logo-field';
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
    <Stack spacing={2}>
      <RHFTextField name="appName" label="نام سایت" disabled={disabled} />
      <RHFTextField
        name="description"
        label="توضیحات کوتاه"
        multiline
        minRows={2}
        disabled={disabled}
      />
      <RHFTextField name="bio" label="متن معرفی" multiline minRows={3} disabled={disabled} />
      <RHFTextField name="enamad" label="کد اعتبار سنجی اینماد" disabled={disabled} />
      <RHFTextField name="enamadLink" label="لینک اینماد" disabled={disabled} />
      <RHFTextField name="enamadLogoUrl" label="لینک تصویر رسمی اینماد" disabled={disabled} />
      <RHFTextField name="zarinLink" label="زرین پال لینک" disabled={disabled} />
    </Stack>
  );
}

function BlogSettingsFields({ disabled }: { disabled: boolean }) {
  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle1" fontWeight={700}>
        تنظیمات صفحه وبلاگ
      </Typography>
      <Typography variant="body2" color="text.secondary">
        عنوان و زیرعنوان نمایش داده‌شده در بالای صفحه وبلاگ را در این بخش تنظیم کنید.
      </Typography>
      <RHFTextField
        name="blogTitle"
        label="عنوان وبلاگ"
        placeholder="الهام، دانش و تجربه برای مسیر ورزشی شما"
        disabled={disabled}
      />
      <RHFTextField
        name="blogSubtitle"
        label="زیرعنوان وبلاگ"
        multiline
        minRows={2}
        placeholder="تازه‌ترین مطالب آموزشی، الهام‌بخش و داستان‌های موفقیت ورزشکاران را کشف کنید."
        helperText="در صورت خالی بودن، متن پیش‌فرض نمایش داده می‌شود."
        disabled={disabled}
      />
    </Stack>
  );
}

function HomeBannerFields({ disabled }: { disabled: boolean }) {
  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle1" fontWeight={700}>
        بنر صفحه اصلی
      </Typography>
      <Typography variant="body2" color="text.secondary">
        بنری که در صفحه اصلی، زیر بخش «پرفروش‌ها» نمایش داده می‌شود. برای نمایش، تصویر را مشخص کنید.
      </Typography>
      <Alert severity="info" sx={{ borderRadius: 1 }}>
        اگر در بخش «اسلایدها» اسلایدی با جایگاه «بنر میانی صفحه خانه» ثبت کرده باشید، همان نمایش
        داده می‌شود و تصویر این بخش نادیده گرفته می‌شود.
      </Alert>
      <RHFSwitch name="homeBannerEnabled" label="نمایش بنر صفحه اصلی" disabled={disabled} />
      <RHFTextField
        name="homeBannerImageUrl"
        label="تصویر بنر"
        placeholder="https://example.com/banner.jpg یا شناسه تصویر"
        helperText="آدرس کامل تصویر یا شناسه ۲۴ کاراکتری رسانه. در صورت خالی بودن، بنر نمایش داده نمی‌شود."
        disabled={disabled}
      />
      <RHFTextField
        name="homeBannerHref"
        label="لینک بنر"
        placeholder="/store"
        helperText="مقصد کلیک روی بنر. در صورت خالی بودن، به فروشگاه می‌رود."
        disabled={disabled}
      />
      <RHFTextField
        name="homeBannerAlt"
        label="متن جایگزین تصویر (alt)"
        placeholder="توضیح کوتاه تصویر بنر"
        disabled={disabled}
      />
    </Stack>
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
    textStyle === 'ticker' ? messages.join('   •   ') : (messages[0] ?? 'پیام نوار تبلیغاتی');
  const safeBackground =
    background &&
    !/url\s*\(|[;{}]/i.test(background) &&
    /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|linear-gradient\()/i.test(background.trim())
      ? background.trim()
      : 'linear-gradient(90deg, #8F1D1D, #B83232)';

  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle1" fontWeight={700}>
        نوار تبلیغاتی بالای سایت
      </Typography>
      <Typography variant="body2" color="text.secondary">
        نواری تمام‌عرض به ارتفاع ۴۰ پیکسل در موبایل و ۶۰ پیکسل در دسکتاپ که بالای هدر دیده می‌شود.
        اگر تصویری وارد نکنید، پیام‌های پیش‌فرض متنی نمایش داده می‌شود. کاربر می‌تواند نوار را ببندد
        و تا پایان همان بازدید بسته می‌ماند.
      </Typography>
      <Alert severity="info" sx={{ borderRadius: 1 }}>
        اگر در بخش «اسلایدها» اسلایدی با جایگاه «نوار تبلیغاتی بالای سایت» ثبت کرده باشید، همان
        نمایش داده می‌شود و تصویرهای این بخش نادیده گرفته می‌شوند. این فیلدها فقط برای سازگاری با
        تنظیمات قبلی نگه داشته شده‌اند.
      </Alert>
      <Stack spacing={0.75}>
        <Typography variant="caption" color="text.secondary">
          پیش‌نمایش حالت متنی
        </Typography>
        <Box
          aria-label="پیش‌نمایش نوار تبلیغاتی"
          sx={{
            height: { xs: 40, md: 60 },
            px: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            borderRadius: 1,
            background: safeBackground,
            color: 'common.white',
          }}
        >
          <Typography
            title={previewText}
            sx={{
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontSize: { xs: 11.5, sm: 13 },
              fontWeight: 700,
            }}
          >
            {previewText}
          </Typography>
        </Box>
      </Stack>
      <RHFSwitch name="topPromoEnabled" label="نمایش نوار تبلیغاتی" disabled={disabled} />
      <RHFTextField
        name="topPromoImageUrl"
        label="تصویر نوار (دسکتاپ)"
        placeholder="https://example.com/promo.jpg یا شناسه تصویر"
        // The desktop strip is 60px tall and full viewport width; a 2x export
        // stays crisp on dense screens without relying on a cropped thumbnail.
        helperText="ابعاد پیشنهادی: ۲۸۸۰ × ۱۲۰ پیکسل. تصویر تمام‌عرض و شبیه نوار بالای دیجی‌کالا نمایش داده می‌شود؛ متن را در مرکز امن نگه دارید."
        disabled={disabled}
      />
      <RHFTextField
        name="topPromoMobileImageUrl"
        label="تصویر نوار (موبایل)"
        placeholder="اختیاری"
        helperText="ابعاد پیشنهادی: ۱۰۸۰ × ۱۰۰ پیکسل. در نسخه موبایل متن را کوتاه، درشت و در مرکز امن نگه دارید."
        disabled={disabled}
      />
      <RHFTextField
        name="topPromoHref"
        label="لینک نوار"
        placeholder="/outlet"
        helperText="مقصد کلیک. در صورت خالی بودن، نوار قابل کلیک نیست."
        disabled={disabled}
      />
      <RHFTextField
        name="topPromoAlt"
        label="متن جایگزین تصویر (alt)"
        placeholder="توضیح کوتاه کمپین"
        disabled={disabled}
      />
      <Divider />
      <Typography variant="subtitle2" fontWeight={700}>
        حالت متنی پیش‌فرض (وقتی اسلاید تصویری وجود ندارد)
      </Typography>
      <RHFTextField name="topPromoText1" label="پیام اول" disabled={disabled} />
      <RHFTextField name="topPromoText2" label="پیام دوم" disabled={disabled} />
      <RHFTextField name="topPromoText3" label="پیام سوم" disabled={disabled} />
      <RHFTextField
        select
        name="topPromoTextStyle"
        label="مدل نمایش پیام‌ها"
        helperText="محو: تعویض نرم، اسلاید: حرکت عمودی، نواری: حرکت پیوسته افقی"
        disabled={disabled}
      >
        <MenuItem value="fade">محو نرم</MenuItem>
        <MenuItem value="slide">اسلاید عمودی</MenuItem>
        <MenuItem value="ticker">نوار متحرک</MenuItem>
      </RHFTextField>
      <RHFTextField
        name="topPromoBackground"
        label="پس‌زمینه بنر پیش‌فرض"
        placeholder="#101010 یا linear-gradient(90deg, #8F1D1D, #B83232)"
        helperText="رنگ HEX، RGB یا گرادیان CSS وارد کنید."
        disabled={disabled}
      />
    </Stack>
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
      <Card>
        <CardContent>
          <Box display="flex" alignItems="center" justifyContent="center" minHeight={240}>
            <CircularProgress size={28} />
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="outlined">
      <CardHeader title="مشخصات عمومی" subheader="اطلاعات تماس و برند را در این بخش مدیریت کنید." />
      <Divider />
      <CardContent>
        <Stack spacing={3}>
          {error ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={() => refresh()}>
                  تلاش مجدد
                </Button>
              }
            >
              {error}
            </Alert>
          ) : null}

          {!canEdit ? (
            <Alert severity="info">
              سطح دسترسی شما فقط برای مشاهده است. برای اعمال تغییرات با مدیر سیستم هماهنگ شوید.
            </Alert>
          ) : null}

          <Form methods={methods as any} onSubmit={handleSubmit}>
            <Stack spacing={3}>
              <LogoField disabled={fieldsDisabled} />
              <BasicInfoFields disabled={fieldsDisabled} />
              <BlogSettingsFields disabled={fieldsDisabled} />
              <AddressesField disabled={fieldsDisabled} />
              <PhonesField disabled={fieldsDisabled} />
              <SocialsField disabled={fieldsDisabled} />
              <HotLinksField disabled={fieldsDisabled} />
              <RHFTextField
                name="videoBackground"
                label="ویدئو پس‌زمینه"
                placeholder="https://example.com/background-video.mp4"
                disabled={fieldsDisabled}
              />
              <HomeBannerFields disabled={fieldsDisabled} />
              <TopPromoFields disabled={fieldsDisabled} />

              <CardActions sx={{ px: 0 }}>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={saving || !canEdit}
                  startIcon={saving ? <CircularProgress size={18} color="inherit" /> : null}
                >
                  ذخیره تغییرات
                </Button>
                <Button variant="text" onClick={handleReset} disabled={saving}>
                  بازنشانی
                </Button>
              </CardActions>
            </Stack>
          </Form>
        </Stack>
      </CardContent>
    </Card>
  );
}
