'use client';

import Socials, { SocialLink } from '@/layout/components/socials';
import { useSiteInfo } from '@/hooks/admin/site-settings/hooks';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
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
      onOpenChange={(isOpen) => {
        if (!isOpen) handleSocialsClose();
      }}
    >
      <DialogOverlay />
      <DialogContent
        aria-labelledby="welcome-social-title"
        aria-describedby="welcome-social-description"
        className="w-[min(calc(100vw-24px),420px)] max-w-[420px] overflow-hidden rounded-xl p-0"
      >
        <div className="space-y-3 px-5 pb-4 pt-6 text-center">
          <DialogTitle id="welcome-social-title" className="text-lg font-extrabold">
            ما رو دنبال کن
          </DialogTitle>
          <DialogDescription id="welcome-social-description" className="text-[13px] leading-7">
            در شبکه‌های اجتماعی پادیرا را دنبال کن تا از خبرهای تازه عقب نمانی.
          </DialogDescription>
          <Socials
            links={links.filter((x) => x.platform !== 'torob' && x.platform !== 'digikala')}
          />
        </div>
        <div className="px-5 pb-5">
          <Button className="w-full" onClick={handleSocialsClose}>
            بستن
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
