'use client';

import {
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Stack,
  Step,
  StepButton,
  Stepper,
  Typography,
} from '@mui/material';

const WORKFLOW_STEPS = [
  'منبع محصول',
  'مقصدها',
  'اطلاعات محصول',
  'واریانت و رسانه',
  'بازبینی و اجرا',
];

export function ProductCreationWorkflowProgress({
  activeStep,
  highestStep = activeStep,
  onStepChange,
}: {
  activeStep: number;
  highestStep?: number;
  onStepChange?: (step: number) => void;
}) {
  const safeActiveStep = Math.max(0, Math.min(activeStep, WORKFLOW_STEPS.length - 1));
  const safeHighestStep = Math.max(
    safeActiveStep,
    Math.min(highestStep, WORKFLOW_STEPS.length - 1),
  );
  return (
    <Card
      variant="outlined"
      component="nav"
      aria-label="مراحل ساخت محصول"
      sx={{
        bgcolor: 'background.paper',
        // Keep the workflow navigation in normal flow on phones/tablets. Multiple
        // sticky surfaces were able to cover fields and action buttons while scrolling.
        position: { lg: 'sticky' },
        top: { lg: 16 },
        zIndex: 4,
        backdropFilter: 'blur(10px)',
      }}
    >
      <CardContent sx={{ py: 1.5, px: { xs: 0.75, sm: 2 }, '&:last-child': { pb: 1.5 } }}>
        <Stack spacing={1} sx={{ display: { xs: 'flex', sm: 'none' } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
            <Typography variant="caption" color="text.secondary">
              مرحلهٔ {(safeActiveStep + 1).toLocaleString('fa-IR')} از{' '}
              {WORKFLOW_STEPS.length.toLocaleString('fa-IR')}
            </Typography>
            <Chip size="small" label={WORKFLOW_STEPS[safeActiveStep]} color="primary" />
          </Stack>
          <LinearProgress
            variant="determinate"
            value={((safeActiveStep + 1) / WORKFLOW_STEPS.length) * 100}
            aria-label={`پیشرفت مرحله ${safeActiveStep + 1} از ${WORKFLOW_STEPS.length}`}
          />
        </Stack>
        <Stepper
          activeStep={safeActiveStep}
          alternativeLabel
          sx={{
            display: { xs: 'none', sm: 'flex' },
            width: '100%',
            '& .MuiStep-root': { minWidth: 0, px: { xs: 0.25, sm: 1 } },
            '& .MuiStepLabel-label': {
              whiteSpace: { xs: 'normal', sm: 'nowrap' },
              fontSize: { xs: '0.68rem', sm: '0.875rem' },
              lineHeight: 1.35,
            },
          }}
        >
          {WORKFLOW_STEPS.map((label, index) => (
            <Step key={label} completed={index < safeHighestStep}>
              <StepButton
                onClick={() => onStepChange?.(index)}
                disabled={!onStepChange || index > safeHighestStep + 1}
                aria-label={`رفتن به مرحله ${index + 1}: ${label}`}
              >
                {label}
              </StepButton>
            </Step>
          ))}
        </Stepper>
      </CardContent>
    </Card>
  );
}
