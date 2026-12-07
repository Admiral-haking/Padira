'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, InputAdornment, Stack, TextField } from '@mui/material';
import LocalOfferRoundedIcon from '@mui/icons-material/LocalOfferRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';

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
        <TextField
          label="کد تخفیف"
          placeholder="مثلاً OFF10"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          fullWidth
          inputProps={{ dir: 'ltr', maxLength: 40 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <LocalOfferRoundedIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
          size="medium"
          helperText={
            state.offerCode
              ? 'کد فعلی روی این سفارش اعمال شده است.'
              : 'اگر کد دارید، همین‌جا وارد کنید.'
          }
          sx={{ '& input': { letterSpacing: '0.04em', fontWeight: 700 } }}
        />
        <Button
          type="button"
          variant="contained"
          onClick={handleApply}
          startIcon={<CheckRoundedIcon />}
          sx={{ minWidth: { sm: 112 }, minHeight: 48, fontWeight: 800, borderRadius: 1 }}
        >
          اعمال
        </Button>
        {state.offerCode ? (
          <Button
            type="button"
            variant="text"
            color="error"
            onClick={handleRemove}
            sx={{ minHeight: 48, fontWeight: 700, borderRadius: 1 }}
          >
            حذف
          </Button>
        ) : null}
      </Stack>
      <OfferCodeStatus result={check} isChecking={isChecking} onRemove={handleRemove} />
    </Stack>
  );
}
