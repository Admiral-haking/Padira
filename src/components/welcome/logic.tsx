'use client';

import Socials, { SocialLink } from '@/layout/components/socials';
import { useSiteInfo } from '@/hooks/admin/site-settings/hooks';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

export default function WelcomeLogic() {
  const params = useSearchParams();
  const { data } = useSiteInfo();

  const [social, setSocial] = useState(false);
  const toastShownRef = useRef(false);

  const offer = params?.get('offer');

  const links = useMemo<SocialLink[]>(() => {
    const source = data?.socials ?? [];
    return source.filter((item) => item.url && item.platform);
  }, [data?.socials]);

  const showOfferToast = useCallback(() => {
    if (toastShownRef.current) return;

    const storedOffer = localStorage.getItem('offerX');
    if (!offer && !storedOffer) return;

    toastShownRef.current = true;
    toast.message('شما یک کد تخفیف برای استفاده دارید.', {
      duration: 20_000,
      action: {
        label: 'برو به فروشگاه',
        onClick: () => {
          window.location.href = '/store';
        },
      },
    });
  }, [offer, toastShownRef.current]);

  useEffect(() => {
    if (offer) {
      localStorage.setItem('offerX', offer);
    }

    const hasCoupon = Boolean(offer || localStorage.getItem('offerX'));
    if (!hasCoupon) return;

    const modalSeen = localStorage.getItem('socials-modal') === '1';

    if (offer && !modalSeen && links.length > 0) {
      setSocial(true);
    } else if (offer) showOfferToast();
  }, [offer, links]);

  function handleSocialsClose() {
    localStorage.setItem('socials-modal', '1');
    setSocial(false);
    showOfferToast();
  }

  return (
    <Dialog
      open={social}
      onClose={(_, reason) => {
        if (reason === 'backdropClick' || reason === 'escapeKeyDown') {
          handleSocialsClose();
          return;
        }
        handleSocialsClose();
      }}
      fullWidth
      maxWidth="xs"
      slotProps={{
        backdrop: {
          sx: {
            bgcolor: 'rgba(16,16,16,.34)',
          },
        },
        paper: {
          sx: {
            width: 'min(calc(100vw - 24px), 420px)',
            borderRadius: 1,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 12px 36px rgba(16,16,16,.16)',
            overflow: 'hidden',
            backgroundImage: 'none',
          },
        },
      }}
    >
      <Box
        sx={{
          bgcolor: 'background.paper',
        }}
      >
        <DialogTitle sx={{ pb: 0.5, fontSize: 18, fontWeight: 750, textAlign: 'center' }}>
          ما رو دنبال کن
        </DialogTitle>
      </Box>
      <DialogContent sx={{ px: 2, pb: 1.25 }}>
        <Stack spacing={1} alignItems="center" textAlign="center">
          <Typography sx={{ color: 'text.secondary', lineHeight: 1.7, fontSize: 13 }}>
            در شبکه‌های اجتماعی پادیرا را دنبال کن تا از خبرهای تازه عقب نمانی.
          </Typography>
          <Socials
            links={links.filter((x) => x.platform !== 'torob' && x.platform !== 'digikala')}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2, pt: 0 }}>
        <Button fullWidth variant="contained" onClick={handleSocialsClose}>
          بستن
        </Button>
      </DialogActions>
    </Dialog>
  );
}
