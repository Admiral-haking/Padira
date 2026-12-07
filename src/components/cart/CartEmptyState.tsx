import Link from 'next/link';
import { Box, Button, Typography } from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';

export function CartEmptyState() {
  return (
    <Box
      sx={{
        p: { xs: 3, md: 4 },
        border: '1px dashed',
        borderColor: 'divider',
        borderRadius: 1.6,
        textAlign: 'center',
      }}
    >
      <Box
        component="img"
        src="/generated-store-assets/empty-cart.png"
        alt=""
        aria-hidden="true"
        sx={{ width: { xs: 150, md: 190 }, maxWidth: '60%', mb: 1, opacity: 0.96 }}
      />
      <Typography variant="subtitle1" color="text.secondary" sx={{ mb: 1 }}>
        سبد خرید شما خالی است.
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        محصولات مورد نظر خود را به سبد اضافه کنید.
      </Typography>
      <Button
        component={Link}
        href="/store"
        variant="contained"
        startIcon={<StorefrontRoundedIcon />}
        sx={{ borderRadius: 1.25, fontWeight: 800 }}
      >
        مشاهده محصولات
      </Button>
    </Box>
  );
}
