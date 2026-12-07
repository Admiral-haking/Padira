'use client';

import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import { Box, Button, Chip, Container, Stack, Typography } from '@mui/material';
import { ProductCreationErrorSummary } from './ProductCreationErrorSummary';
import { ProductCreationStepFooter } from './ProductCreationStepFooter';
import { ProductCreationSummary, type ProductCreationSummaryValue } from './ProductCreationSummary';
import { ProductCreationStepGuide } from './ProductCreationStepGuide';
import { ProductCreationWorkflowProgress } from './ProductCreationWorkflowProgress';
import {
  getProductCreationAdvancedToolsState,
  getVisibleProductCreationStep,
} from './product-creation-shell-contract';
import type { ProductCreationFieldIssue } from './product-creation-workflow';

export function ProductCreationShell({
  title,
  subtitle,
  activeStep,
  highestStep,
  summary,
  issues,
  loading,
  canContinue,
  previewPassed,
  onStepChange,
  onBack,
  onNext,
  advancedToolsOpen = false,
  onToggleAdvancedTools,
  children,
}: {
  title: string;
  subtitle: string;
  activeStep: number;
  highestStep: number;
  summary: ProductCreationSummaryValue;
  issues: ProductCreationFieldIssue[];
  loading?: boolean;
  canContinue: boolean;
  previewPassed?: boolean;
  onStepChange: (step: number) => void;
  onBack: () => void;
  onNext: () => void;
  advancedToolsOpen?: boolean;
  onToggleAdvancedTools?: () => void;
  children: React.ReactNode;
}) {
  const visible = getVisibleProductCreationStep(activeStep);
  const advancedTools = getProductCreationAdvancedToolsState(advancedToolsOpen);
  return (
    <Container maxWidth="xl" sx={{ py: { xs: 1.5, md: 3 }, overflowX: 'hidden' }} dir="rtl">
      <Stack spacing={{ xs: 1.5, md: 2.5 }}>
        <Box
          component="header"
          sx={(theme) => ({
            p: { xs: 1.75, md: 2.5 },
            border: 1,
            borderColor: 'divider',
            borderRadius: 3,
            bgcolor: 'background.paper',
            backgroundImage: `linear-gradient(135deg, ${theme.palette.action.hover}, transparent 62%)`,
          })}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ md: 'center' }}
            gap={2}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="overline"
                color="primary.main"
                fontWeight={800}
                sx={{ letterSpacing: '0.04em' }}
              >
                ساخت و ارسال محصول در مارکت‌پلیس
              </Typography>
              <Typography variant="h4" fontWeight={800} sx={{ textWrap: 'balance' }}>
                {title}
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 760 }}>
                {subtitle}
              </Typography>
            </Box>
            <Stack
              direction="row"
              flexWrap="wrap"
              useFlexGap
              gap={0.75}
              sx={{ alignSelf: { xs: 'stretch', md: 'center' } }}
              aria-label="خلاصه وضعیت فرم"
            >
              <Chip
                size="small"
                variant="outlined"
                label={`مرحله ${(visible.activeStep + 1).toLocaleString('fa-IR')} از ۵`}
              />
              <Chip
                size="small"
                color={summary.blockingIssues ? 'warning' : 'success'}
                aria-live="polite"
                label={
                  summary.blockingIssues
                    ? `${summary.blockingIssues.toLocaleString('fa-IR')} مورد نیازمند اصلاح`
                    : 'آماده ادامه'
                }
              />
              {summary.pendingIssues ? (
                <Chip
                  size="small"
                  color="warning"
                  variant="outlined"
                  label={`${summary.pendingIssues.toLocaleString('fa-IR')} مورد در انتظار`}
                />
              ) : null}
              {onToggleAdvancedTools ? (
                <Button
                  type="button"
                  size="small"
                  variant={advancedToolsOpen ? 'contained' : 'outlined'}
                  color={advancedToolsOpen ? 'primary' : 'inherit'}
                  startIcon={<TuneOutlinedIcon />}
                  onClick={onToggleAdvancedTools}
                  aria-expanded={advancedToolsOpen}
                  aria-controls="product-creation-advanced-tools"
                  sx={{ minHeight: 40, whiteSpace: 'nowrap' }}
                >
                  {advancedTools.label}
                </Button>
              ) : null}
            </Stack>
          </Stack>
          {onToggleAdvancedTools ? (
            <Typography
              id="product-creation-advanced-tools"
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mt: 1, overflowWrap: 'anywhere' }}
            >
              {advancedTools.description}
            </Typography>
          ) : null}
        </Box>
        <ProductCreationWorkflowProgress
          activeStep={visible.activeStep}
          highestStep={highestStep}
          onStepChange={onStepChange}
        />
        <ProductCreationStepGuide activeStep={visible.activeStep} />
        <Box sx={{ display: { xs: 'block', md: 'none' } }}>
          <ProductCreationSummary summary={summary} />
        </Box>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 280px' },
            gap: { xs: 1.5, md: 2 },
            alignItems: 'start',
          }}
        >
          <Stack spacing={{ xs: 1.5, md: 2 }} sx={{ minWidth: 0 }}>
            <ProductCreationErrorSummary issues={issues} />
            {children}
            <ProductCreationStepFooter
              activeStep={visible.activeStep}
              stepCount={5}
              canContinue={canContinue}
              previewPassed={previewPassed}
              loading={loading}
              onBack={onBack}
              onNext={onNext}
            />
          </Stack>
          <Box sx={{ display: { xs: 'none', md: 'block' } }}>
            <ProductCreationSummary summary={summary} />
          </Box>
        </Box>
      </Stack>
    </Container>
  );
}
