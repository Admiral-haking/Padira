'use client';

import { useState } from 'react';
import { TextField } from '@mui/material';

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
    <TextField
      variant="standard"
      value={text}
      placeholder={placeholder}
      sx={{
        width: '100%',
        maxWidth,
        '& .MuiInputBase-input': {
          boxSizing: 'border-box',
          minWidth: 0,
          px: 0.25,
          fontSize: 12.5,
          fontVariantNumeric: 'tabular-nums',
        },
      }}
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
      slotProps={{
        input: {
          inputProps: {
            inputMode: 'numeric',
            dir: 'ltr',
            style: { direction: 'ltr', textAlign: 'left' },
          },
        },
      }}
    />
  );
}
