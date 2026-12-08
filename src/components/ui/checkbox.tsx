import * as React from 'react';

import { cn } from '@/lib/utils';

type CheckboxProps = React.ComponentProps<'input'> & { indeterminate?: boolean };

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, type: _type, indeterminate = false, ...props }, forwardedRef) => {
    const ref = React.useRef<HTMLInputElement>(null);

    React.useImperativeHandle(forwardedRef, () => ref.current as HTMLInputElement);
    React.useEffect(() => {
      if (ref.current) ref.current.indeterminate = indeterminate;
    }, [indeterminate]);

    return (
      <input
        ref={ref}
        type="checkbox"
        data-slot="checkbox"
        className={cn(
          'size-4 accent-[var(--accent)] focus-visible:outline-2 focus-visible:outline-ring',
          className,
        )}
        {...props}
      />
    );
  },
);
Checkbox.displayName = 'Checkbox';

export { Checkbox };
