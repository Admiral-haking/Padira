'use client';

import { axiosRequest } from '@/utils/axios-request';
import {
  Box,
  Button,
  CircularProgress,
  Container,
  Grid,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import digikala from '@/layout/assets/digikala.jpeg';
import Image from 'next/image';
import { SaveDigikalaVendor } from './components/save-vendor';
import { CheckBox, Error as ErrorIcon } from '@mui/icons-material';
import Orderly from '@/components/orderly';
import { SaveDigikalaKeys } from './components/pairs-dialog';
import Link from 'next/link';
import { Vendor, dateFormatter } from './index';

export function useDigikalaHomeViewController() {
  const [vendors, setVendors] = useState<Record<string, Vendor>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [save, setSave] = useState(false);
  const [keyDialog, setKeyDialog] = useState('');
  const [authDialog, setAuthDialog] = useState('');
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  function handleLoadVendors() {
    setLoading(true);
    setError(null);
    axiosRequest('/api/digikala?service=dgk', { credentials: 'include' })
      .then(async (r) => {
        if (!r.ok) throw new Error(await r.text());
        return r.json() as Promise<Record<string, Vendor>>;
      })
      .then((res) => {
        if (mountedRef.current) setVendors(res);
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setError('خطا در بارگیری شعبه‌های دیجی‌کالا');
        toast.error('خطا در بارگیری شعبه‌های دیجی‌کالا');
      })
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });
  }

  function handleGenerateKeys(vendorId: string) {
    if (!window.confirm('کلیدهای قبلی از دسترس خارج خواهند شد. از این عملیات اطمینان دارید؟'))
      return;

    setLoading(true);
    axiosRequest('/api/digikala/auth?vendorId=' + encodeURIComponent(vendorId), {
      credentials: 'include',
    })
      .then(async (r) => {
        if (!r.ok) throw new Error(await r.text());
        return r.json() as Promise<{ publicKey: string }>;
      })
      .then((res) => {
        const blob = new Blob([res.publicKey], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'public.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success('کلیدهای عمومی و خصوصی ساخته شدند. کلید عمومی دانلود شد.');
        toast.info('کلید عمومی را در اختیار دیجی‌کالا قرار دهید. سپس اقدام به اعتبارسنجی کنید.');
        handleLoadVendors();
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        const msg = err instanceof Error ? err.message : '';
        toast.error(msg ? `خطا در ساخت کلیدها: ${msg}` : 'خطا در ساخت کلیدهای دیجی‌کالا');
      })
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });
  }

  function handleAuthToken(vendorId: string) {
    setAuthDialog(vendorId);
  }

  function submitAuthCode(vendorId: string, authorization_code: string) {
    setLoading(true);
    axiosRequest('/api/digikala/auth', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendorId, authorization_code: authorization_code.trim() }),
    })
      .then(async (r) => {
        if (!r.ok) {
          const payload = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload?.error || 'auth_failed');
        }
        return r.json();
      })
      .then(() => {
        if (!mountedRef.current) return;
        toast.success('اعتبارسنجی با موفقیت انجام شد.');
        setAuthDialog('');
        handleLoadVendors();
      })
      .catch((err) => {
        if (!mountedRef.current) return;
        const msg = err instanceof Error ? err.message : '';
        toast.error(
          msg
            ? `خطای اعتبارسنجی: ${msg}`
            : 'خطای اعتبارسنجی: از صحت کلیدها و زمان کد اطمینان حاصل کنید.',
        );
      })
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });
  }

  const vendorNames = useMemo(() => Object.keys(vendors), [vendors]);

  useEffect(handleLoadVendors, []);

  return {
    vendors,
    setVendors,
    loading,
    setLoading,
    error,
    setError,
    save,
    setSave,
    keyDialog,
    setKeyDialog,
    authDialog,
    setAuthDialog,
    mountedRef,
    handleLoadVendors,
    handleGenerateKeys,
    handleAuthToken,
    submitAuthCode,
    vendorNames,
  };
}
