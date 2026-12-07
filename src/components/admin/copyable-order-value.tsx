'use client';

import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import { ButtonBase, Tooltip, type SxProps, type Theme } from '@mui/material';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { copyTextToClipboard } from '@/utils/clipboard';

/** Turn display values into safe clipboard text without copying placeholder UI. */
export function getCopyableOrderValue(value: unknown): string | null {
  const text = String(value ?? '').trim();
  return text && text !== '—' ? text : null;
}

/**
 * Shared order-detail copy action. It keeps the feedback and the browser
 * compatibility fallback consistent for all order fields.
 */
export async function copyOrderValue(label: string, value: unknown): Promise<boolean> {
  const text = getCopyableOrderValue(value);
  if (!text) {
    toast.warning(`برای «${label}» مقداری برای کپی وجود ندارد.`);
    return false;
  }

  try {
    await copyTextToClipboard(text);
    toast.success(`${label} کپی شد.`);
    return true;
  } catch {
    toast.error(`کپی «${label}» انجام نشد.`);
    return false;
  }
}

type CopyableOrderValueProps = {
  label: string;
  value: unknown;
  children?: ReactNode;
  sx?: SxProps<Theme>;
};

/**
 * A keyboard-accessible, discoverable value control for order details. The
 * complete rendered value is the click target; the icon is only an affordance.
 */
export default function CopyableOrderValue({
  label,
  value,
  children,
  sx,
}: CopyableOrderValueProps) {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const text = getCopyableOrderValue(value);

  useEffect(
    () => () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    },
    [],
  );

  const handleCopy = async () => {
    const wasCopied = await copyOrderValue(label, value);
    if (!wasCopied) return;

    setCopied(true);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopied(false), 1600);
  };

  return (
    <Tooltip title={text ? `برای کپی ${label} کلیک کنید` : `${label} قابل کپی نیست`}>
      <span>
        <ButtonBase
          type="button"
          disabled={!text}
          aria-label={text ? `کپی ${label}` : `${label} قابل کپی نیست`}
          onClick={() => void handleCopy()}
          sx={
            [
              {
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                maxWidth: '100%',
                borderRadius: 0.75,
                color: 'inherit',
                font: 'inherit',
                textAlign: 'inherit',
                '& .copyable-order-value-icon': {
                  color: 'text.disabled',
                  fontSize: '1em',
                  transition: 'color 150ms ease',
                },
                '&:hover .copyable-order-value-icon, &:focus-visible .copyable-order-value-icon': {
                  color: 'primary.main',
                },
                '&:focus-visible': {
                  outline: '2px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: 2,
                },
              },
              ...(Array.isArray(sx) ? sx : sx === undefined ? [] : [sx]),
            ] as SxProps<Theme>
          }
        >
          <span>{children ?? text}</span>
          {copied ? (
            <CheckRoundedIcon className="copyable-order-value-icon" aria-hidden="true" />
          ) : (
            <ContentCopyRoundedIcon className="copyable-order-value-icon" aria-hidden="true" />
          )}
        </ButtonBase>
      </span>
    </Tooltip>
  );
}
