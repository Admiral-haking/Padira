'use client';
import { Box } from '@mui/material';
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { LOGIN_CODE_LENGTH } from '@/auth/login-code-constants';

export const RESEND_SECONDS = 60;
const clean = (raw: string) =>
  raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');

export function OtpInput({
  value,
  onChange,
  disabled,
  hasError,
  isVerifying,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  hasError: boolean;
  isVerifying: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [focused, setFocused] = useState<number | null>(null);
  const focus = (i: number) =>
    refs.current[Math.max(0, Math.min(LOGIN_CODE_LENGTH - 1, i))]?.focus();
  useEffect(() => {
    const id = window.setTimeout(() => focus(value.length), 80);
    return () => clearTimeout(id);
  }, []);
  const change = (i: number, raw: string) => {
    const digits = clean(raw);
    if (!digits) return;
    const next = (
      value.slice(0, i) +
      digits +
      (digits.length === 1 ? value.slice(i + 1) : '')
    ).slice(0, LOGIN_CODE_LENGTH);
    onChange(next);
    focus(i + digits.length);
  };
  const key = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Backspace') return;
    e.preventDefault();
    if (value[i]) onChange(value.slice(0, i) + value.slice(i + 1));
    else if (i > 0) {
      onChange(value.slice(0, i - 1) + value.slice(i));
      focus(i - 1);
    }
  };
  const paste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const next = clean(e.clipboardData.getData('text')).slice(0, LOGIN_CODE_LENGTH);
    onChange(next);
    focus(next.length);
  };
  const tone = hasError ? 'error' : isVerifying ? 'success' : 'primary';
  return (
    <Box
      dir="ltr"
      style={{ direction: 'ltr' }}
      sx={{
        display: 'grid',
        gridTemplateColumns: `repeat(${LOGIN_CODE_LENGTH}, minmax(0, 1fr))`,
        gap: 'clamp(8px, 3vw, 12px)',
        maxWidth: 292,
        mx: 'auto',
      }}
    >
      {Array.from({ length: LOGIN_CODE_LENGTH }, (_, i) => value[i] ?? '').map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={digit}
          onChange={(e) => change(i, e.target.value)}
          onKeyDown={(e) => key(i, e)}
          onPaste={paste}
          onFocus={() => setFocused(i)}
          onBlur={() => setFocused(null)}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          aria-label={`رقم ${i + 1}`}
          style={{
            width: '100%',
            minWidth: 0,
            height: 'clamp(56px, 18vw, 68px)',
            boxSizing: 'border-box',
            textAlign: 'center',
            fontSize: 'clamp(1.35rem, 6vw, 1.8rem)',
            fontWeight: 900,
            fontFamily: 'monospace',
            border: `2px solid var(--mui-palette-${tone}-${focused === i || digit ? 'main' : 'light'})`,
            borderRadius: 14,
            outline: 'none',
            background: `rgba(var(--mui-palette-${tone}-mainChannel) / ${digit ? 0.08 : 0.03})`,
            color: `var(--mui-palette-${tone}-main)`,
            boxShadow:
              focused === i
                ? `0 0 0 4px rgba(var(--mui-palette-${tone}-mainChannel) / .15)`
                : 'none',
            opacity: disabled ? 0.65 : 1,
          }}
        />
      ))}
    </Box>
  );
}
