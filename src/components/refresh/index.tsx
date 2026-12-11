import { RefreshCw } from 'lucide-react';
import type { ComponentProps } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type RefreshButtonProps = Omit<ComponentProps<typeof Button>, 'children' | 'size' | 'variant'>;

export function RefreshButton({ className, title, type, ...props }: RefreshButtonProps) {
  return (
    <Button
      {...props}
      type={type ?? 'button'}
      title={title ?? 'بازآوری'}
      aria-label={props['aria-label'] ?? 'بازآوری'}
      variant="ghost"
      size="icon"
      className={cn('h-10 w-10 shrink-0', className)}
    >
      <RefreshCw aria-hidden="true" className="size-5" />
    </Button>
  );
}
