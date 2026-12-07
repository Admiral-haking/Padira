import { Button, Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 8, md: 12 } }}>
      <Stack
        alignItems="center"
        justifyContent="center"
        sx={{ width: '100%', textAlign: 'center' }}
        gap={2}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 900, color: 'secondary.main' }}>
          خطای ۴۰۴
        </Typography>
        <Typography component="h1" sx={{ fontSize: { xs: 26, md: 34 }, fontWeight: 900 }}>
          این صفحه پیدا نشد
        </Typography>
        <Typography variant="body1" color="text.secondary">
          ممکن است آدرس تغییر کرده باشد. به خانه برگردید یا محصولات را ببینید.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems="center">
          <Button LinkComponent={Link} href="/" variant="contained">
            برو به خانه
          </Button>
          <Button LinkComponent={Link} href="/store" variant="outlined">
            مشاهده فروشگاه
          </Button>
        </Stack>
      </Stack>
    </Container>
  );
}
