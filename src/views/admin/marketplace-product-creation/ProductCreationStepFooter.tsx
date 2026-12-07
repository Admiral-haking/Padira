'use client';

import { Button, Stack } from '@mui/material';
import { getProductCreationFooterLabels } from './product-creation-shell-contract';

export function ProductCreationStepFooter({
  activeStep,
  stepCount,
  canContinue,
  previewPassed = true,
  loading = false,
  onBack,
  onNext,
}: {
  activeStep: number;
  stepCount: number;
  canContinue: boolean;
  previewPassed?: boolean;
  loading?: boolean;
  onBack: () => void;
  onNext: () => void;
}) {
  const labels = getProductCreationFooterLabels(activeStep, stepCount, previewPassed);
  const canPreview = activeStep === stepCount - 1 && !previewPassed;
  return (
    <Stack
      direction="row"
      spacing={1}
      justifyContent="space-between"
      sx={{
        // Do not overlay the form on touch breakpoints; reserve sticky actions for
        // desktop where the content column and summary have enough room.
        position: { lg: 'sticky' },
        bottom: { lg: 'calc(8px + env(safe-area-inset-bottom))' },
        zIndex: 3,
        p: 1,
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        bgcolor: 'background.paper',
        boxShadow: 2,
        backdropFilter: 'blur(10px)',
      }}
    >
      <Button
        variant="outlined"
        onClick={onBack}
        disabled={!labels.back || loading}
        sx={{ minHeight: 44, flex: { xs: 1, sm: '0 0 auto' }, minWidth: { xs: 0, sm: 120 } }}
      >
        {labels.back || 'بازگشت'}
      </Button>
      <Button
        variant="contained"
        onClick={onNext}
        disabled={(!canContinue && !canPreview) || loading}
        sx={{ minHeight: 44, flex: { xs: 1, sm: '0 0 auto' }, minWidth: { xs: 0, sm: 160 } }}
      >
        {loading ? 'در حال بررسی…' : labels.next}
      </Button>
    </Stack>
  );
}
