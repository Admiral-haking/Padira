import Link from 'next/link';
import { Button, Paper, Stack, Typography } from '@mui/material';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';

export default function EmptyState() {
  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 2, md: 3 },
        textAlign: 'center',
        borderRadius: 1,
        border: '1px dashed',
        borderColor: 'divider',
      }}
    >
      <Stack
        sx={{
          width: 48,
          height: 48,
          borderRadius: '50%',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          mb: 1.25,
          bgcolor: 'action.hover',
          color: 'text.secondary',
        }}
      >
        <LocalShippingRoundedIcon fontSize="large" />
      </Stack>
      <Typography sx={{ fontSize: 17, fontWeight: 700, mb: 0.5 }}>
        هنوز سفارشی ثبت نشده است
      </Typography>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ maxWidth: 420, mx: 'auto', mb: 1.5 }}
      >
        از فروشگاه ما بازدید کنید، محصول دلخواهتان را انتخاب کنید و اولین سفارش خود را ثبت نمایید.
        ارسال سریع و پشتیبانی همیشگی همراه شماست.
      </Typography>
      <Button component={Link} href="/store" variant="contained" sx={{ px: 2.5, borderRadius: 1 }}>
        شروع خرید
      </Button>
    </Paper>
  );
}
