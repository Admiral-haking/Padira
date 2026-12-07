import { Stack, Typography } from '@mui/material';
import ContextHelpButton from '@/components/help/context-help-button';

type CheckoutPageHeaderProps = {
  title: string;
  hint?: string;
};

export function CheckoutPageHeader({ title, hint }: CheckoutPageHeaderProps) {
  return (
    <Stack spacing={0.35} sx={{ mb: 1 }}>
      <Stack direction="row" alignItems="center" gap={0.5}>
        <Typography
          id="checkout-step-title"
          tabIndex={-1}
          variant="h4"
          fontWeight={900}
          sx={{
            fontSize: { xs: '1.25rem', md: '1.6rem' },
            scrollMarginTop: 'calc(var(--top-promo-height, 0px) + 76px)',
            outline: 'none',
          }}
        >
          {title}
        </Typography>
        <ContextHelpButton label={title} />
      </Stack>
      {hint ? (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ display: { xs: 'none', sm: 'block' }, fontSize: { xs: 12.5, sm: 14 } }}
        >
          {hint}
        </Typography>
      ) : null}
    </Stack>
  );
}
