import Link from 'next/link';
import { Box, Typography } from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';
import { Button } from '@/components/ui/button';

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
        src={PADIRA_FALLBACK_ASSETS.tools}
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
      <Button asChild size="lg" className="rounded-lg font-extrabold">
        <Link href="/store">
          <StorefrontRoundedIcon />
          مشاهده محصولات
        </Link>
      </Button>
    </Box>
  );
}
