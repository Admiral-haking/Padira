'use client';

import { ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

/** Consistent, safe return control for nested admin screens and direct links. */
export default function AdminBackButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const goBack = () => {
    // Directly opening an admin detail page has no useful in-app history.
    const cameFromThisAdmin = (() => {
      try {
        return new URL(document.referrer).origin === window.location.origin;
      } catch {
        return false;
      }
    })();
    if (cameFromThisAdmin) router.back();
    else router.push('/admin');
  };
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={goBack}
      aria-label="بازگشت"
      title="بازگشت"
      className={compact ? 'size-9' : 'size-10'}
    >
      <ArrowRight aria-hidden="true" />
    </Button>
  );
}
