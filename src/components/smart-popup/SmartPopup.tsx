'use client';

import {
  Box,
  Button,
  Dialog,
  DialogContent,
  IconButton,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { SmartPopupConfig, SmartPopupStep } from '@/hooks/admin/site-settings/hooks';

type SmartPopupProps = {
  config?: SmartPopupConfig | null;
};

function normalizePages(pages?: string[]) {
  return (pages ?? []).map((page) => String(page ?? '').trim()).filter(Boolean);
}

function pageMatches(pathname: string, pages: string[]) {
  if (!pages.length) return true;
  return pages.some((pattern) => {
    if (pattern === '*') return true;
    if (pattern.endsWith('/*')) {
      const prefix = pattern.slice(0, -1);
      return pathname.startsWith(prefix);
    }
    return pathname === pattern;
  });
}

function normalizeSteps(steps?: SmartPopupStep[]) {
  return (steps ?? []).filter((step) => {
    return Boolean(step?.title?.trim() || step?.body?.trim() || step?.imageUrl?.trim());
  });
}

export default function SmartPopup({ config }: SmartPopupProps) {
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const steps = useMemo(() => normalizeSteps(config?.steps), [config?.steps]);
  const pages = useMemo(() => normalizePages(config?.pages), [config?.pages]);
  const storageKey = `smart-popup:${config?.version || '1'}`;
  const currentStep = steps[stepIndex];

  useEffect(() => {
    if (!config?.enabled || !steps.length || !pageMatches(pathname, pages)) {
      setOpen(false);
      return;
    }

    if (config.showOnce !== false && window.localStorage.getItem(storageKey) === '1') {
      setOpen(false);
      return;
    }

    const timer = window.setTimeout(
      () => {
        setStepIndex(0);
        setOpen(true);
      },
      Math.max(0, Number(config.delayMs ?? 1200)),
    );

    return () => window.clearTimeout(timer);
  }, [
    config?.enabled,
    config?.showOnce,
    config?.delayMs,
    pages,
    pathname,
    steps.length,
    storageKey,
  ]);

  function closePopup() {
    if (config?.showOnce !== false) {
      window.localStorage.setItem(storageKey, '1');
    }
    setOpen(false);
  }

  if (!config?.enabled || !currentStep) {
    return null;
  }

  const imageUrl = currentStep.imageUrl?.trim();

  return (
    <Dialog
      open={open}
      onClose={closePopup}
      maxWidth={false}
      aria-labelledby="smart-popup-title"
      slotProps={{
        backdrop: {
          sx: {
            backgroundColor: 'rgba(16, 16, 16, 0.34)',
          },
        },
        paper: {
          sx: {
            position: 'fixed',
            insetInlineEnd: { xs: 12, sm: 24 },
            insetInlineStart: { xs: 12, sm: 'auto' },
            bottom: { xs: 66, sm: 16 },
            m: 0,
            width: { xs: 'auto', sm: 380 },
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: { xs: 'calc(100dvh - 104px)', sm: 'calc(100dvh - 48px)' },
            borderRadius: 1,
            overflow: 'hidden',
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 12px 36px rgba(16,16,16,.16)',
            backgroundImage: 'none',
          },
        },
      }}
      sx={{
        '& .MuiDialog-container': {
          alignItems: 'flex-end',
          justifyContent: 'flex-start',
        },
        '& .MuiDialog-paper': {
          animation: 'smartPopupIn 320ms cubic-bezier(.22,1,.36,1)',
        },
        '@keyframes smartPopupIn': {
          from: { opacity: 0, transform: 'translateX(28px) translateY(8px) scale(.98)' },
          to: { opacity: 1, transform: 'translateX(0) translateY(0) scale(1)' },
        },
        '@media (prefers-reduced-motion: reduce)': {
          '& .MuiDialog-paper': { animation: 'none' },
        },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          bgcolor: 'background.paper',
        }}
      >
        <IconButton
          aria-label="بستن"
          onClick={closePopup}
          sx={{
            position: 'absolute',
            top: 8,
            insetInlineEnd: 8,
            zIndex: 2,
            bgcolor: 'rgba(255,255,255,.88)',
            color: 'text.primary',
            width: 44,
            height: 44,
            border: '1px solid',
            borderColor: 'divider',
            '&:hover': { bgcolor: 'common.white' },
          }}
        >
          <CloseRoundedIcon />
        </IconButton>

        {imageUrl ? (
          <Box
            component="img"
            src={imageUrl}
            alt={currentStep.title || 'smart popup'}
            sx={{
              display: 'block',
              width: '100%',
              height: { xs: 140, sm: 170 },
              objectFit: 'contain',
              p: { xs: 1.25, sm: 1.5 },
              bgcolor: 'grey.100',
            }}
          />
        ) : null}

        <SmartPopupStepContent
          currentStep={currentStep}
          stepIndex={stepIndex}
          stepCount={steps.length}
          closePopup={closePopup}
          onNext={() => setStepIndex((current) => current + 1)}
        />
      </Box>
    </Dialog>
  );
}

function SmartPopupStepContent({
  currentStep,
  stepIndex,
  stepCount,
  closePopup,
  onNext,
}: {
  currentStep: SmartPopupStep;
  stepIndex: number;
  stepCount: number;
  closePopup: () => void;
  onNext: () => void;
}) {
  return (
    <DialogContent sx={{ px: 1.5, py: 1.5 }}>
      <Stack spacing={1}>
        {stepCount > 1 ? (
          <LinearProgress
            variant="determinate"
            value={((stepIndex + 1) / stepCount) * 100}
            sx={{ height: 4, borderRadius: 999 }}
          />
        ) : null}

        <Stack spacing={0.5}>
          {currentStep.title ? (
            <Typography id="smart-popup-title" sx={{ fontSize: 16, fontWeight: 700 }}>
              {currentStep.title}
            </Typography>
          ) : null}
          {currentStep.body ? (
            <Typography
              variant="body1"
              color="text.secondary"
              sx={{ whiteSpace: 'pre-line', lineHeight: 1.7, fontSize: 13 }}
            >
              {currentStep.body}
            </Typography>
          ) : null}
        </Stack>

        <Stack direction="row" gap={1} sx={{ '& > *': { minWidth: 0 } }}>
          {currentStep.actionHref?.trim() && currentStep.actionLabel ? (
            <Button
              variant="contained"
              href={currentStep.actionHref?.trim()}
              onClick={closePopup}
              fullWidth
              sx={{ minHeight: 42, borderRadius: 1, fontWeight: 700 }}
            >
              {currentStep.actionLabel}
            </Button>
          ) : null}
          {stepIndex >= stepCount - 1 ? (
            <Button
              variant={currentStep.actionHref?.trim() ? 'outlined' : 'contained'}
              onClick={closePopup}
              fullWidth
              sx={{ minHeight: 42, borderRadius: 1, fontWeight: 700 }}
            >
              بستن
            </Button>
          ) : (
            <Button
              variant="contained"
              onClick={onNext}
              fullWidth
              sx={{ minHeight: 42, borderRadius: 1, fontWeight: 700 }}
            >
              مرحله بعد
            </Button>
          )}
        </Stack>
      </Stack>
    </DialogContent>
  );
}
