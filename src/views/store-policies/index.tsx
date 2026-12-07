import {
  AccountBalanceWalletRounded,
  AssignmentReturnRounded,
  CheckCircleRounded,
  LocalShippingRounded,
  ScheduleRounded,
  SupportAgentRounded,
} from '@mui/icons-material';
import { Box, Chip, Container, Divider, Grid, Paper, Stack, Typography } from '@mui/material';

import { TOROB_STORE_PROFILE } from '@/content/torob-store-profile';

export type StorePolicyKind = 'payment' | 'shipping' | 'returns';

type PolicyItem = {
  title: string;
  body: string;
  icon: typeof CheckCircleRounded;
};

const CONTENT: Record<StorePolicyKind, { eyebrow: string; title: string; lead: string }> = {
  payment: {
    eyebrow: 'پرداخت امن و شفاف',
    title: 'روش‌های پرداخت پادیرا',
    lead: 'روش‌های پرداخت فعال و نتیجهٔ درگاه پیش از نهایی‌کردن سفارش برای شما روشن است.',
  },
  shipping: {
    eyebrow: 'ارسال از پادیرا',
    title: 'شرایط ارسال و تحویل کالا',
    lead: 'روش ارسال و هزینهٔ آن قبل از ثبت سفارش نمایش داده می‌شود و وضعیت سفارش از حساب کاربری قابل پیگیری است.',
  },
  returns: {
    eyebrow: 'خرید با خیال راحت',
    title: 'تست، تعویض و مرجوعی کالا',
    lead: 'در صورت مغایرت یا ایراد، ابتدا با پشتیبانی هماهنگ کنید تا مسیر بررسی و بازگشت روشن باشد.',
  },
};

const ITEMS: Record<StorePolicyKind, PolicyItem[]> = {
  payment: [
    {
      title: 'درگاه‌های اعتباری',
      body: 'ترب‌پی، اسنپ‌پی، دیجی‌پی، باجت و ازکی‌وام در صورت فعال‌بودن برای سفارش نمایش داده می‌شوند.',
      icon: AccountBalanceWalletRounded,
    },
    {
      title: 'پرداخت مستقیم',
      body: 'پرداخت آنلاین از مسیر درگاه مستقیم فروشگاه انجام می‌شود و نتیجهٔ آن به سفارش شما برمی‌گردد.',
      icon: CheckCircleRounded,
    },
    {
      title: 'پیگیری نتیجه',
      body: 'بعد از پرداخت، وضعیت سفارش را از بخش سفارش‌ها بررسی کنید. در صورت کسر وجه و نهایی‌نشدن سفارش، با پشتیبانی تماس بگیرید.',
      icon: SupportAgentRounded,
    },
  ],
  shipping: [
    {
      title: 'ارسال با پست',
      body: 'روش اصلی ارسال فروشگاه پست است و کد رهگیری پس از ثبت مرسوله در سفارش نمایش داده می‌شود.',
      icon: LocalShippingRounded,
    },
    {
      title: 'هزینهٔ ارسال',
      body: `هزینهٔ پستی ثابت ${TOROB_STORE_PROFILE.fixedShippingToman.toLocaleString('fa-IR')} تومان است؛ مبلغ نهایی سبد خرید و سفارش ملاک است.`,
      icon: CheckCircleRounded,
    },
    {
      title: 'تحویل فوری در مشهد',
      body: 'برای محدوده‌های مشمول شهر مشهد، تحویل فوری ممکن است فعال باشد؛ محدوده و زمان هنگام ثبت سفارش مشخص می‌شود.',
      icon: ScheduleRounded,
    },
  ],
  returns: [
    {
      title: `مهلت بررسی ${TOROB_STORE_PROFILE.returnWindowDays} روزه`,
      body: 'پس از تحویل، کالا را در مهلت اعلام‌شده بررسی کنید و در صورت مغایرت یا ایراد درخواست خود را ثبت کنید.',
      icon: AssignmentReturnRounded,
    },
    {
      title: 'شرایط پذیرش',
      body: 'کالا باید استفاده‌نشده و همراه بسته‌بندی و متعلقات اصلی باشد؛ ایراد یا مغایرت جداگانه بررسی می‌شود.',
      icon: CheckCircleRounded,
    },
    {
      title: 'هماهنگی با پشتیبانی',
      body: 'پیش از ارسال کالا برای تعویض یا مرجوعی، شماره سفارش و شرح مشکل را برای پشتیبانی ارسال کنید.',
      icon: SupportAgentRounded,
    },
  ],
};

export default function StorePolicyView({ kind }: { kind: StorePolicyKind }) {
  const content = CONTENT[kind];
  return (
    <Container component="article" maxWidth="lg" dir="rtl" sx={{ py: { xs: 3, md: 7 } }}>
      <Stack spacing={{ xs: 2, md: 3 }}>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 5 },
            borderRadius: { xs: 2.5, md: 4 },
            color: '#fff',
            overflow: 'hidden',
            background: 'linear-gradient(135deg, #16131d 0%, #31213f 62%, #a21654 150%)',
          }}
        >
          <Stack spacing={1.25} sx={{ maxWidth: 760 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#f5c2dd' }}>
              {content.eyebrow}
            </Typography>
            <Typography component="h1" variant="h3" sx={{ fontWeight: 900 }}>
              {content.title}
            </Typography>
            <Typography sx={{ lineHeight: 2, color: 'rgba(255,255,255,.82)' }}>
              {content.lead}
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ pt: 0.5 }}>
              <Chip
                icon={<CheckCircleRounded />}
                label="اطلاعات شفاف قبل از خرید"
                sx={{ color: '#fff', bgcolor: 'rgba(255,255,255,.12)' }}
              />
              {kind === 'shipping' ? (
                <Chip
                  icon={<LocalShippingRounded />}
                  label="ارسال با پست"
                  sx={{ color: '#fff', bgcolor: 'rgba(255,255,255,.12)' }}
                />
              ) : null}
            </Stack>
          </Stack>
        </Paper>

        <Grid container spacing={{ xs: 1.5, md: 2 }}>
          {ITEMS[kind].map((item) => {
            const Icon = item.icon;
            return (
              <Grid key={item.title} size={{ xs: 12, md: 4 }}>
                <Paper
                  component="section"
                  elevation={0}
                  sx={{
                    height: '100%',
                    p: { xs: 2, md: 2.5 },
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 2.5,
                  }}
                >
                  <Stack spacing={1.25}>
                    <Box
                      sx={{
                        width: 42,
                        height: 42,
                        display: 'grid',
                        placeItems: 'center',
                        borderRadius: 1.5,
                        color: 'secondary.main',
                        bgcolor: 'action.hover',
                      }}
                    >
                      <Icon aria-hidden="true" />
                    </Box>
                    <Typography component="h2" sx={{ fontSize: 17, fontWeight: 850 }}>
                      {item.title}
                    </Typography>
                    <Typography color="text.secondary" sx={{ lineHeight: 1.95 }}>
                      {item.body}
                    </Typography>
                  </Stack>
                </Paper>
              </Grid>
            );
          })}
        </Grid>

        {kind === 'payment' ? (
          <Paper
            component="section"
            elevation={0}
            sx={{ p: { xs: 2, md: 3 }, border: 1, borderColor: 'divider', borderRadius: 2.5 }}
          >
            <Typography component="h2" sx={{ fontSize: 18, fontWeight: 850, mb: 1 }}>
              روش‌های قابل ارائه
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {TOROB_STORE_PROFILE.paymentMethods.map((method) => (
                <Chip key={method} label={method} variant="outlined" />
              ))}
            </Stack>
          </Paper>
        ) : null}

        {kind === 'shipping' ? (
          <Paper
            component="section"
            elevation={0}
            sx={{ p: { xs: 2, md: 3 }, border: 1, borderColor: 'divider', borderRadius: 2.5 }}
          >
            <Typography component="h2" sx={{ fontSize: 18, fontWeight: 850, mb: 1 }}>
              خلاصهٔ شرایط ارسال
            </Typography>
            <Stack divider={<Divider flexItem />}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                gap={1}
                py={1}
              >
                <Typography color="text.secondary">هزینهٔ ثابت پستی</Typography>
                <Typography fontWeight={800}>
                  {TOROB_STORE_PROFILE.fixedShippingToman.toLocaleString('fa-IR')} تومان
                </Typography>
              </Stack>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                gap={1}
                py={1}
              >
                <Typography color="text.secondary">امکان ارسال رایگان</Typography>
                <Typography fontWeight={800}>
                  {TOROB_STORE_PROFILE.freeShippingAvailable
                    ? 'در صورت فعال‌بودن برای سفارش'
                    : 'ندارد'}
                </Typography>
              </Stack>
            </Stack>
          </Paper>
        ) : null}
      </Stack>
    </Container>
  );
}
