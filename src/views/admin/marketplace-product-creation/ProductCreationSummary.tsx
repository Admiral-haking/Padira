'use client';

import { Card, CardContent, Chip, Stack, Typography } from '@mui/material';

export type ProductCreationSummaryValue = {
  sourceLabel: string;
  destinationCount: number;
  variantCount: number;
  blockingIssues: number;
  pendingIssues: number;
  activeStep?: number;
};

export function ProductCreationSummary({ summary }: { summary: ProductCreationSummaryValue }) {
  return (
    <Card variant="outlined" sx={{ position: { lg: 'sticky' }, top: { lg: 96 } }}>
      <CardContent sx={{ p: { xs: 1.5, md: 2 } }}>
        <Stack spacing={1.25}>
          <Typography variant="subtitle1" fontWeight={800}>
            خلاصهٔ کار
          </Typography>
          {typeof summary.activeStep === 'number' ? (
            <Typography variant="caption" color="text.secondary">
              مرحلهٔ {(summary.activeStep + 1).toLocaleString('fa-IR')} از ۵
            </Typography>
          ) : null}
          <Stack spacing={0.75}>
            <Typography variant="caption" color="text.secondary">
              منبع انتخاب‌شده
            </Typography>
            <Typography variant="body2" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
              {summary.sourceLabel}
            </Typography>
          </Stack>
          <Stack spacing={0.75}>
            <Typography variant="caption" color="text.secondary">
              دامنهٔ ثبت
            </Typography>
            <Typography variant="body2" fontWeight={700}>
              {summary.destinationCount.toLocaleString('fa-IR')} مقصد ·{' '}
              {summary.variantCount.toLocaleString('fa-IR')} واریانت
            </Typography>
          </Stack>
          <Stack direction="row" flexWrap="wrap" gap={0.75} useFlexGap>
            {summary.blockingIssues ? (
              <Chip
                size="small"
                color="error"
                label={`نیازمند اصلاح همین مرحله: ${summary.blockingIssues}`}
              />
            ) : (
              <Chip size="small" color="success" label="بدون خطای پایه" />
            )}
            {summary.pendingIssues ? (
              <Chip size="small" color="warning" label={`در انتظار: ${summary.pendingIssues}`} />
            ) : null}
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.8 }}>
            ثبت نهایی فقط با پاسخ معتبر و read-back مقصد موفق محسوب می‌شود؛ timeout یا مغایرت تأیید
            نیست.
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}
