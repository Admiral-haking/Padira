'use client';
import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

import { LOGIN_CODE_LENGTH } from '@/auth/login-code-constants';
import { Input } from '@/components/ui/input';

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
  const toneClass = hasError
    ? 'border-destructive text-destructive focus-visible:border-destructive focus-visible:ring-destructive/20'
    : isVerifying
      ? 'border-emerald-500 text-emerald-700 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20 dark:text-emerald-300'
      : 'border-primary/40 text-primary focus-visible:border-primary focus-visible:ring-primary/20';
  return (
    <div
      dir="ltr"
      className="mx-auto grid w-full max-w-[292px] gap-[clamp(8px,3vw,12px)]"
      style={{
        direction: 'ltr',
        gridTemplateColumns: `repeat(${LOGIN_CODE_LENGTH}, minmax(0, 1fr))`,
      }}
    >
      {Array.from({ length: LOGIN_CODE_LENGTH }, (_, i) => value[i] ?? '').map((digit, i) => (
        <Input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={digit}
          onChange={(e) => change(i, e.target.value)}
          onKeyDown={(e) => key(i, e)}
          onPaste={paste}
          disabled={disabled}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          aria-label={`رقم ${i + 1}`}
          aria-invalid={hasError}
          className={`h-[clamp(56px,18vw,68px)] min-w-0 rounded-[14px] border-2 px-0 text-center font-mono text-[clamp(1.35rem,6vw,1.8rem)] font-black shadow-none transition-[border-color,background-color,box-shadow] focus-visible:ring-4 ${toneClass} ${hasError ? 'bg-destructive/10' : isVerifying ? 'bg-emerald-500/10' : digit ? 'bg-primary/10' : 'bg-background'}`}
        />
      ))}
    </div>
  );
}
