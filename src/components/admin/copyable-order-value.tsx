'use client';

import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { copyTextToClipboard } from '@/utils/clipboard';

/** Turn display values into safe clipboard text without copying placeholder UI. */
export function getCopyableOrderValue(value: unknown): string | null {
  const text = String(value ?? '').trim();
  return text && text !== '—' ? text : null;
}

/** Copy an order value and keep feedback consistent across the admin. */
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
};

/** A keyboard-accessible, discoverable value control for order details. */
export default function CopyableOrderValue({ label, value, children }: CopyableOrderValueProps) {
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
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={!text}
      title={text ? `برای کپی ${label} کلیک کنید` : `${label} قابل کپی نیست`}
      aria-label={text ? `کپی ${label}` : `${label} قابل کپی نیست`}
      onClick={() => void handleCopy()}
      className="inline-flex h-auto max-w-full justify-start gap-1 p-0 text-inherit hover:bg-transparent hover:text-inherit"
    >
      <span className="min-w-0">{children ?? text}</span>
      {copied ? (
        <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
      ) : (
        <Copy className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
    </Button>
  );
}
