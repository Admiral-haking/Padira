'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import Keypad, { PhoneDisplay } from './keypad';
import { useKioskLock } from './use-kiosk-lock';
import { normalizeIranMobile } from '@/utils/iran-mobile';
import { requestJson } from '@/utils/axios-request';

type KioskProps = {
  appName: string;
  logoUrl?: string | null;
  message: string;
  exitCode: string;
};

type Phase = 'entry' | 'sending' | 'done';

const DONE_DURATION_MS = 3500;

export default function KioskView({ appName, logoUrl, message, exitCode }: KioskProps) {
  const router = useRouter();
  useKioskLock();

  const [phone, setPhone] = useState('');
  const [phase, setPhase] = useState<Phase>('entry');
  const [error, setError] = useState('');
  const [returning, setReturning] = useState(false);
  const [smsSent, setSmsSent] = useState<boolean | null>(null);
  const [marketingConsent, setMarketingConsent] = useState(false);

  const doneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Guards against the auto-submit firing twice for one completed number.
  const submittingFor = useRef<string | null>(null);

  const complete = normalizeIranMobile(phone) !== null;

  useEffect(
    () => () => {
      if (doneTimer.current) clearTimeout(doneTimer.current);
    },
    [],
  );

  const resetToEntry = useCallback(() => {
    submittingFor.current = null;
    setPhone('');
    setPhase('entry');
    setError('');
    setReturning(false);
    setSmsSent(null);
    setMarketingConsent(false);
  }, []);

  const requestFullscreen = useCallback(() => {
    const root = document.documentElement;
    if (document.fullscreenElement || typeof root.requestFullscreen !== 'function') return;
    root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
      // Browsers may deny fullscreen outside a trusted tap. The fixed kiosk
      // overlay still keeps the page locked; the next keypad tap can try again.
    });
  }, []);

  const exitFullscreen = useCallback(() => {
    if (!document.fullscreenElement || typeof document.exitFullscreen !== 'function') return;
    document.exitFullscreen().catch(() => {});
  }, []);

  const submit = useCallback(
    async (normalized: string) => {
      setPhase('sending');
      setError('');

      const payload = await requestJson<{ data?: { isReturning?: boolean; smsSent?: boolean } }>(
        '/api/admin/kiosk/visit',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: normalized, marketingConsent }),
        },
      );

      if (payload?.error) {
        setError(payload.error);
        setPhase('entry');
        submittingFor.current = null;
        return;
      }

      setReturning(Boolean(payload?.data?.isReturning));
      setSmsSent(Boolean(payload?.data?.smsSent));
      setPhase('done');
      // Hand the tablet to the next customer without staff touching it.
      doneTimer.current = setTimeout(resetToEntry, DONE_DURATION_MS);
    },
    [resetToEntry, marketingConsent],
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (phase !== 'entry') return;
      requestFullscreen();
      setError('');

      setPhone((current) => {
        if (current.length >= 11) return current;
        const next = current + digit;

        // The exit code is typed on this same pad — it is short, so it can only
        // match before a real number is under way.
        if (next === exitCode) {
          setTimeout(() => {
            exitFullscreen();
            router.push('/admin');
          }, 0);
          return '';
        }

        // Submit the instant the number is valid; there is no confirm button.
        const normalized = normalizeIranMobile(next);
        if (normalized && submittingFor.current !== normalized) {
          submittingFor.current = normalized;
          // Let the final digit paint before the request swaps the screen.
          setTimeout(() => submit(normalized), 260);
        }

        return next;
      });
    },
    [phase, exitCode, requestFullscreen, exitFullscreen, router, submit],
  );

  const handleBackspace = useCallback(() => {
    if (phase !== 'entry') return;
    setError('');
    submittingFor.current = null;
    setPhone((current) => current.slice(0, -1));
  }, [phase]);

  return (
    <div className="kiosk-root">
      <div className="kiosk-card">
        <div className="kiosk-head">
          {logoUrl ? <img src={logoUrl} alt={appName} className="kiosk-logo" /> : null}
          <h1 className="kiosk-title">{appName}</h1>
        </div>

        {phase === 'done' ? (
          <div className="kiosk-done">
            <div className="kiosk-check" aria-hidden>
              <svg viewBox="0 0 52 52" width="96" height="96">
                <circle
                  className="kiosk-check__circle"
                  cx="26"
                  cy="26"
                  r="24"
                  fill="none"
                  strokeWidth="3"
                />
                <path
                  className="kiosk-check__mark"
                  fill="none"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14 27l8 8 16-16"
                />
              </svg>
            </div>
            <p className="kiosk-done__title">{returning ? 'خوش برگشتید!' : 'ثبت شد، ممنون!'}</p>
            <p className="kiosk-done__text">
              {smsSent
                ? 'شماره شما ثبت شد و پیامک ارسال شد.'
                : 'شماره شما ثبت شد؛ ارسال پیامک نیاز به بررسی تنظیمات دارد.'}
            </p>
          </div>
        ) : (
          <>
            {message ? <p className="kiosk-message">{message}</p> : null}

            <label className="kiosk-message" style={{ fontSize: '0.78rem', marginTop: 0 }}>
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(event) => setMarketingConsent(event.target.checked)}
                style={{ marginInlineEnd: 8 }}
              />
              دریافت پیامک اطلاع‌رسانی و پیشنهادهای فروشگاه را می‌پذیرم.
            </label>

            <PhoneDisplay value={phone} complete={complete} />

            <div className="kiosk-error" role="status">
              {error || (phase === 'sending' ? 'در حال ثبت…' : '')}
            </div>

            <Keypad
              onDigit={handleDigit}
              onBackspace={handleBackspace}
              disabled={phase === 'sending'}
              complete={complete}
            />
          </>
        )}
      </div>
    </div>
  );
}
