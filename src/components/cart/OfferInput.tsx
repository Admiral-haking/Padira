'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Stack } from '@mui/material';
import LocalOfferRoundedIcon from '@mui/icons-material/LocalOfferRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { checkOfferCodeAction, type OfferCodeCheckResult } from '@/app/(public)/cart/actions';
import { useAuth } from '@/auth';
import { useCart } from '@/hooks/cart/useCart';
import { cloneState } from './cart-summary-helpers';
import OfferCodeStatus from './offer-code-status';

export default function OfferInput() {
  const { state, lines, setOfferCode } = useCart();
  const { user } = useAuth();
  const [code, setCode] = useState(state.offerCode ?? '');
  const [check, setCheck] = useState<OfferCodeCheckResult>({ status: 'idle' });
  const [isChecking, setIsChecking] = useState(false);
  const cartRef = useRef({ state, lines });
  const requestRef = useRef(0);
  const rejectedCodeRef = useRef<string | null>(null);
  const checkRef = useRef<OfferCodeCheckResult>({ status: 'idle' });

  useEffect(() => {
    setCode(state.offerCode ?? '');
  }, [state.offerCode]);

  useEffect(() => {
    const offerX = window.localStorage.getItem('offerX');

    if (!offerX) return;

    setOfferCode(offerX.trim().toUpperCase());
  }, [setOfferCode]);

  useEffect(() => {
    cartRef.current = { state, lines };
  }, [state, lines]);

  useEffect(() => {
    checkRef.current = check;
  }, [check]);

  // Only the parts of the cart the offer rules actually read: re-checking the
  // code on every keystroke of the address form would be pure round-trips.
  const linesKey = useMemo(
    () => lines.map((line) => `${line.variantId}:${line.qty ?? line.requestedQty ?? 0}`).join('|'),
    [lines],
  );
  const appliedCode = state.offerCode?.trim() ?? '';
  const userId = user?._id ?? user?.id ?? '';

  useEffect(() => {
    if (!appliedCode || !linesKey) {
      requestRef.current += 1;
      setIsChecking(false);
      const currentCheck = checkRef.current;
      if (
        !appliedCode &&
        currentCheck.status === 'rejected' &&
        currentCheck.code === rejectedCodeRef.current
      ) {
        return;
      }
      setCheck({ status: 'idle' });
      return;
    }

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setIsChecking(true);

    const timer = setTimeout(() => {
      const { state: currentState, lines: currentLines } = cartRef.current;
      const snapshot = cloneState({ ...currentState, lines: currentLines });
      checkOfferCodeAction(snapshot)
        .then((result) => {
          if (requestRef.current === requestId) {
            setCheck(result);
            if (result.status === 'rejected') {
              rejectedCodeRef.current = result.code;
              window.localStorage.removeItem('offerX');
              setOfferCode(null);
            }
          }
        })
        .catch((error) => {
          console.error('checkOfferCodeAction failed', error);
          if (requestRef.current === requestId) {
            setCheck({ status: 'error', message: 'بررسی کد تخفیف با خطا مواجه شد.' });
          }
        })
        .finally(() => {
          if (requestRef.current === requestId) {
            setIsChecking(false);
          }
        });
    }, 400);

    return () => clearTimeout(timer);
    // `savedLines` gates cart-recovery-only codes; `userId` gates the per-account rules.
  }, [appliedCode, linesKey, state.savedLines.length, userId, setOfferCode]);

  const handleApply = () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      rejectedCodeRef.current = null;
      setOfferCode(null);
      return;
    }
    rejectedCodeRef.current = null;
    setOfferCode(trimmed);
  };

  const handleRemove = () => {
    rejectedCodeRef.current = null;
    setCode('');
    window.localStorage.removeItem('offerX');
    setOfferCode(null);
  };

  return (
    <Stack spacing={1} sx={{ p: { xs: 0, sm: 0.5 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="stretch">
        <div className="min-w-0 flex-1">
          <Label htmlFor="offer-code-input">کد تخفیف</Label>
          <div className="relative mt-2">
            <LocalOfferRoundedIcon className="pointer-events-none absolute start-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="offer-code-input"
              placeholder="مثلاً OFF10"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              dir="ltr"
              maxLength={40}
              aria-describedby="offer-code-help"
              className="h-12 ps-10 font-bold tracking-[0.04em]"
            />
          </div>
          <p id="offer-code-help" className="mt-1 text-xs text-muted-foreground">
            {state.offerCode
              ? 'کد فعلی روی این سفارش اعمال شده است.'
              : 'اگر کد دارید، همین‌جا وارد کنید.'}
          </p>
        </div>
        <Button
          type="button"
          variant="default"
          size="lg"
          onClick={handleApply}
          className="min-h-12 font-extrabold sm:min-w-28"
        >
          <CheckRoundedIcon />
          اعمال
        </Button>
        {state.offerCode ? (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={handleRemove}
            className="min-h-12 font-bold text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            حذف
          </Button>
        ) : null}
      </Stack>
      <OfferCodeStatus result={check} isChecking={isChecking} onRemove={handleRemove} />
    </Stack>
  );
}
