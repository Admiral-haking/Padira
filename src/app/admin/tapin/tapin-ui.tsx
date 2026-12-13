'use client';

import * as React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type TapinInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  minRows?: number;
  wrapperClassName?: string;
};

export function TapinInput({
  label,
  value,
  onChange,
  multiline = false,
  minRows = 3,
  wrapperClassName,
  className,
  id: suppliedId,
  ...props
}: TapinInputProps) {
  const generatedId = React.useId();
  const id = suppliedId ?? generatedId;

  return (
    <div className={cn('grid min-w-0 gap-1.5', wrapperClassName)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {multiline ? (
        <Textarea
          {...(props as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
          id={id}
          value={value}
          rows={minRows}
          onChange={(event) => onChange(event.target.value)}
          className={className}
        />
      ) : (
        <Input
          {...props}
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={cn('h-10', className)}
        />
      )}
    </div>
  );
}

export type TapinOption = { value: string; label: string };

export function TapinSelect({
  label,
  value,
  onChange,
  options,
  className,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: TapinOption[];
  className?: string;
  disabled?: boolean;
}) {
  const id = React.useId();
  return (
    <div className={cn('grid min-w-0 gap-1.5', className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="flex h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {options.map((option, index) => (
          <option key={`${option.value}-${index}`} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
