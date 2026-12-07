import {
  HelpOutlineRounded,
  LocalShippingRounded,
  LockRounded,
  PaymentsRounded,
  ReceiptLongRounded,
  ShoppingBagRounded,
} from '@mui/icons-material';
import { Alert, Box, Container, Grid, Paper, Stack, Typography } from '@mui/material';

const topics = [
  [
    'خرید و انتخاب کالا',
    'در صفحه کالا، تصاویر، مشخصات و واریانت را بررسی کنید و سپس کالا را به سبد اضافه کنید.',
    ShoppingBagRounded,
  ],
  [
    'سبد و پرداخت',
    'تعداد و اقلام سبد را کنترل کنید، آدرس و روش ارسال را انتخاب کنید و سپس پرداخت را انجام دهید.',
    PaymentsRounded,
  ],
  [
    'پیگیری سفارش',
    'از بخش سفارش‌ها وضعیت پرداخت، آماده‌سازی، ارسال و کد رهگیری را دنبال کنید.',
    ReceiptLongRounded,
  ],
  [
    'ارسال و تحویل',
    'هزینه و زمان ارسال به آدرس و روش انتخابی بستگی دارد و بعد از ثبت سفارش قابل پیگیری است.',
    LocalShippingRounded,
  ],
  [
    'حساب کاربری',
    'برای مشاهده سفارش‌ها و مدیریت اطلاعات، با شماره موبایل خود وارد حساب شوید.',
    LockRounded,
  ],
  [
    'کمک سریع',
    'اگر در هر مرحله سؤال داشتید، علامت سؤال شناور پایین صفحه یا کلید ? را بزنید.',
    HelpOutlineRounded,
  ],
] as const;

export default function HelpView() {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }} dir="rtl">
      <Stack spacing={3}>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 4 },
            borderRadius: 1,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <Typography variant="h4" fontWeight={900}>
            مرکز راهنمای فروشگاه
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1, lineHeight: 2 }}>
            راهنمای کوتاه خرید، پرداخت، سفارش و استفاده از امکانات فروشگاه برای همه کاربران.
          </Typography>
        </Paper>
        <Alert severity="info">
          برای آموزش مرحله‌ای همین صفحه، علامت سؤال شناور را باز کنید. راهنما با توجه به صفحه‌ای که
          در آن هستید تغییر می‌کند.
        </Alert>
        <Grid container spacing={2}>
          {topics.map(([title, body, Icon]) => (
            <Grid key={title} size={{ xs: 12, sm: 6, md: 4 }}>
              <Paper
                elevation={0}
                sx={{
                  height: '100%',
                  p: 2.5,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                }}
              >
                <Stack spacing={1}>
                  <Box sx={{ color: 'primary.main', display: 'flex' }}>
                    <Icon />
                  </Box>
                  <Typography variant="h6" fontWeight={800}>
                    {title}
                  </Typography>
                  <Typography color="text.secondary" sx={{ lineHeight: 1.9 }}>
                    {body}
                  </Typography>
                </Stack>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Stack>
    </Container>
  );
}
