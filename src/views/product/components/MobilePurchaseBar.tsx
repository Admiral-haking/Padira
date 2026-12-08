'use client';

import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import { Box, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { Button as ShadcnButton } from '@/components/ui/button';

import CurrencyMark from '@/components/product/currency-mark';
import { FORMATTER } from './view-client-helpers';

type MobilePurchaseBarProps = {
  price?: number;
  inStock: boolean;
  isPerUnit?: boolean;
  unitOfMeasure?: string;
  onAddToCart: () => void;
  onNotify?: () => void;
};

/**
 * A single fallback CTA for the moment the main buy box leaves the viewport.
 * The component owns its spacer so an invisible bar never reserves page space.
 */
export default function MobilePurchaseBar({
  price,
  inStock,
  isPerUnit = false,
  unitOfMeasure,
  onAddToCart,
  onNotify,
}: MobilePurchaseBarProps) {
  const [isPrimaryActionVisible, setIsPrimaryActionVisible] = useState(true);

  useEffect(() => {
    const primaryAction = document.getElementById('product-primary-purchase-action');
    if (!primaryAction || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => setIsPrimaryActionVisible(entry.intersectionRatio >= 0.5),
      { threshold: 0.5 },
    );
    observer.observe(primaryAction);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const bar = document.getElementById('mobile-purchase-bar');
    if (!bar || isPrimaryActionVisible || typeof ResizeObserver === 'undefined') {
      document.documentElement.style.removeProperty('--mobile-purchase-bar-height');
      return;
    }

    const updateHeight = () => {
      const height = Math.ceil(bar.getBoundingClientRect().height);
      if (height > 0) {
        document.documentElement.style.setProperty('--mobile-purchase-bar-height', `${height}px`);
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--mobile-purchase-bar-height');
    };
  }, [isPrimaryActionVisible]);

  return (
    <>
      <Box
        id="mobile-purchase-bar"
        role="region"
        aria-label="خرید سریع"
        sx={{
          display: isPrimaryActionVisible ? 'none' : 'block',
          position: 'fixed',
          insetInline: { xs: 0, md: 'auto' },
          left: { md: '50%' },
          transform: { md: 'translateX(-50%)' },
          width: { md: 'min(520px, calc(100vw - 48px))' },
          bottom: { xs: 'calc(56px + env(safe-area-inset-bottom, 0px))', lg: 24 },
          zIndex: 1090,
          minHeight: { xs: 64, md: 'auto' },
          px: { xs: 1.25, sm: 2 },
          py: 0.75,
          bgcolor: 'background.paper',
          borderTop: '1px solid',
          border: { md: '1px solid' },
          borderColor: 'divider',
          borderRadius: { md: 2 },
          boxShadow: {
            xs: '0 -8px 24px rgba(16,16,16,.1)',
            md: '0 16px 44px rgba(16,16,16,.18)',
          },
        }}
      >
        <Stack direction="row" alignItems="center" gap={{ xs: 1, sm: 1.5 }}>
          <Stack spacing={0.1} sx={{ minWidth: 0, flex: '0 0 auto' }}>
            {inStock ? (
              <>
                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2 }}>
                  {isPerUnit && unitOfMeasure ? `هر ${unitOfMeasure}` : 'قیمت'}
                </Typography>
                <Stack direction="row" alignItems="center" gap={0.4}>
                  <Typography
                    variant="subtitle1"
                    fontWeight={800}
                    sx={{ lineHeight: 1.2, fontSize: { xs: 14, sm: 16 }, whiteSpace: 'nowrap' }}
                  >
                    {FORMATTER.format(Math.max(0, Math.floor(price ?? 0)))}
                  </Typography>
                  <CurrencyMark size={18} />
                </Stack>
              </>
            ) : (
              <Typography variant="body2" fontWeight={700} color="text.secondary">
                فعلاً ناموجود
              </Typography>
            )}
          </Stack>

          {inStock ? (
            <ShadcnButton
              size="lg"
              variant="default"
              onClick={onAddToCart}
              className="min-h-12 min-w-0 flex-1 rounded-lg text-[13px] font-bold shadow-none sm:text-sm"
            >
              افزودن به سبد خرید
            </ShadcnButton>
          ) : (
            <ShadcnButton
              size="lg"
              variant="default"
              onClick={onNotify}
              className="min-h-12 min-w-0 flex-1 rounded-lg text-[13px] font-bold sm:text-sm"
            >
              <NotificationsActiveOutlinedIcon />
              خبرم کن
            </ShadcnButton>
          )}
        </Stack>
      </Box>
      <Box
        id="mobile-purchase-bar-spacer"
        aria-hidden
        sx={{
          display: { xs: isPrimaryActionVisible ? 'none' : 'block', md: 'none' },
          height: 'var(--mobile-purchase-bar-height, 68px)',
        }}
      />
    </>
  );
}
