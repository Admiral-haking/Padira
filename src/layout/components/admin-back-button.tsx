'use client';

import { ArrowForwardRounded } from '@mui/icons-material';
import { IconButton, Tooltip } from '@mui/material';
import { useRouter } from 'next/navigation';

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
    <Tooltip title="بازگشت">
      <IconButton onClick={goBack} aria-label="بازگشت" size={compact ? 'small' : 'medium'}>
        <ArrowForwardRounded />
      </IconButton>
    </Tooltip>
  );
}
