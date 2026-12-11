'use client';

import { CircleHelp } from 'lucide-react';

import { Button } from '@/components/ui/button';

export default function ContextHelpButton({ label }: { label: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`راهنمای ${label}`}
      title={`راهنمای ${label}`}
      className="size-8 text-muted-foreground"
      onClick={() => window.dispatchEvent(new CustomEvent('site-help:open'))}
    >
      <CircleHelp aria-hidden="true" className="size-4" />
    </Button>
  );
}
