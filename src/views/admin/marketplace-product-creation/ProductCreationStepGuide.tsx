'use client';

import { Box, Stack, Typography } from '@mui/material';
import { getProductCreationStepGuidance } from './product-creation-shell-contract';

export function ProductCreationStepGuide({ activeStep }: { activeStep: number }) {
  const guidance = getProductCreationStepGuidance(activeStep);
  return (
    <Box
      component="aside"
      aria-label="راهنمای مرحلهٔ ساخت محصول"
      aria-live="polite"
      sx={(theme) => ({
        px: { xs: 1.5, sm: 2 },
        py: 1.25,
        border: 1,
        borderColor: 'divider',
        borderInlineStart: `3px solid ${theme.palette.primary.main}`,
        borderRadius: 2,
        bgcolor: 'action.hover',
      })}
    >
      <Stack spacing={0.35}>
        <Typography variant="overline" color="primary.main" fontWeight={800} lineHeight={1.4}>
          راهنمای همین مرحله
        </Typography>
        <Typography variant="subtitle2" fontWeight={800}>
          {guidance.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {guidance.action}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          نتیجه: {guidance.outcome}
        </Typography>
      </Stack>
    </Box>
  );
}
