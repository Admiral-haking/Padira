'use client';

import CreditScoreOutlinedIcon from '@mui/icons-material/CreditScoreOutlined';
import EventRepeatOutlinedIcon from '@mui/icons-material/EventRepeatOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined';
import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

type ProductPolicyBoxProps = {
  /** Product-level guarantee text when available (falls back to اصالت کالا). */
  guarantee?: string;
  /** Lay the four items out in a single horizontal row on wide screens. */
  horizontal?: boolean;
};

type PolicyItem = {
  icon: ReactNode;
  title: string;
  description: string;
};

/**
 * Fixed, clear return/warranty policy box for the product page (backlog item 21).
 * Content is stable and accurate; the warranty row prefers the product's own
 * guarantee text when it exists so it never contradicts catalog data.
 */
export default function ProductPolicyBox({ guarantee, horizontal = false }: ProductPolicyBoxProps) {
  const guaranteeText = guarantee?.trim();

  const items: PolicyItem[] = [
    {
      icon: <EventRepeatOutlinedIcon />,
      title: '۷ روز ضمانت بازگشت',
      description:
        'اگر کالا سالم و آسیب‌ندیده باشد، تا ۷ روز پس از تحویل امکان مرجوع کردن و بازگشت وجه وجود دارد.',
    },
    {
      icon: <WorkspacePremiumOutlinedIcon />,
      title: guaranteeText ? 'گارانتی کالا' : 'اصالت و سلامت کالا',
      description:
        guaranteeText ??
        'کالا اصل و از منابع معتبر تأمین شده و پیش از ارسال از نظر سلامت بررسی می‌شود.',
    },
    {
      icon: <CreditScoreOutlinedIcon />,
      title: 'پرداخت امن',
      description:
        'پرداخت از طریق درگاه امن بانکی انجام می‌شود و امکان پرداخت در محل نیز فراهم است.',
    },
    {
      icon: <VerifiedUserOutlinedIcon />,
      title: 'پشتیبانی پس از خرید',
      description:
        'در صورت مغایرت یا ایراد کالا، تیم پشتیبانی پیگیری تعویض یا مرجوعی را انجام می‌دهد.',
    },
  ];

  return (
    <Box
      component="section"
      aria-label="سیاست بازگشت و گارانتی"
      sx={{
        p: { xs: 1.25, sm: 1.5 },
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.12)',
        background:
          'linear-gradient(145deg, rgba(var(--mui-palette-primary-mainChannel) / 0.055), rgba(var(--mui-palette-background-paperChannel) / 0.98) 42%)',
      }}
    >
      <Typography component="h2" sx={{ fontSize: { xs: 15, md: 17 }, fontWeight: 750, mb: 0.25 }}>
        با خیال راحت خرید کنید
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1, fontSize: 12 }}>
        اصالت، پرداخت و پشتیبانی سفارش شما نزد ما تضمین شده است.
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: horizontal
            ? { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }
            : { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: 0.75,
        }}
      >
        {items.map((item) => (
          <Stack
            key={item.title}
            direction="row"
            spacing={0.75}
            alignItems="flex-start"
            sx={{
              p: 0.75,
              minHeight: 82,
              borderRadius: 1,
              bgcolor: 'background.paper',
              border: '1px solid rgba(var(--mui-palette-primary-mainChannel) / 0.09)',
            }}
          >
            <Box
              sx={{
                mt: 0.125,
                width: 32,
                height: 32,
                flex: '0 0 32px',
                display: 'grid',
                placeItems: 'center',
                borderRadius: 1,
                color: 'primary.main',
                bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.1)',
                '& svg': { fontSize: 20 },
              }}
            >
              {item.icon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={800}>
                {item.title}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ display: 'block', mt: 0.2, fontSize: 11.5, lineHeight: 1.6 }}
              >
                {item.description}
              </Typography>
            </Box>
          </Stack>
        ))}
      </Box>
    </Box>
  );
}
