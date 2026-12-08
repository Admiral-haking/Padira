import * as React from 'react';

import { cn } from '@/lib/utils';

const Switch = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, ...props }, ref) => (
    <label
      data-slot="switch"
      className={cn(
        'relative inline-flex h-6 w-11 cursor-pointer items-center rounded-full bg-muted transition-colors has-[:checked]:bg-accent',
        className,
      )}
    >
      <input ref={ref} type="checkbox" className="peer sr-only" {...props} />
      <span
        aria-hidden
        className="pointer-events-none absolute start-1 size-4 rounded-full bg-background shadow-sm transition-transform peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5"
      />
    </label>
  ),
);
Switch.displayName = 'Switch';

export { Switch };
