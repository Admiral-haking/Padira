'use client';

import { useState } from 'react';

import { Input } from '@/components/ui/input';

import { parseLocalizedNumber } from './index';

/**
 * Standard-variant number field that shows thousands separators while editing, so
 * large تومان prices stay readable. Accepts Persian/Arabic digits and grouped input
 * (parseLocalizedNumber normalizes them) and commits a plain number on blur — only
 * when the value actually changed.
 */
export default function GroupedNumberField({
  defaultValue,
  onCommit,
  maxWidth,
  min,
  placeholder,
}: {
  defaultValue: number;
  onCommit: (value: number) => void;
  maxWidth: number;
  min?: number;
  placeholder?: string;
}) {
  const format = (value: number) => (Number.isFinite(value) ? value.toLocaleString('en-US') : '');
  const [text, setText] = useState(() => format(defaultValue));
  return (
    <Input
      type="text"
      value={text}
      placeholder={placeholder}
      dir="ltr"
      inputMode="numeric"
      style={{ maxWidth, fontVariantNumeric: 'tabular-nums' }}
      className="h-8 min-w-0 rounded-none border-0 border-b border-border bg-transparent px-1 text-left text-[12.5px] shadow-none focus-visible:border-primary focus-visible:ring-0"
      onChange={(event) => {
        const parsed = parseLocalizedNumber(event.target.value, NaN);
        setText(Number.isNaN(parsed) ? '' : format(parsed));
      }}
      onBlur={() => {
        let next = parseLocalizedNumber(text, defaultValue);
        if (min !== undefined) next = Math.max(min, next);
        setText(format(next));
        if (next !== defaultValue) onCommit(next);
      }}
    />
  );
}
