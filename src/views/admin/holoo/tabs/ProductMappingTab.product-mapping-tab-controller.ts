'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { CheckCircleRounded, ErrorRounded, RefreshRounded, SyncRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { HolooProduct, HGroup } from '../types';
import { api } from '../utils';
import { SearchBar } from '../components';

export function useProductMappingTabController() {
  const [mappings, setMappings] = useState<{ sku: string; erpcode: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [autoBusy, setAutoBusy] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [sku, setSku] = useState('');
  const [holooCode, setHolooCode] = useState('');
  const [found, setFound] = useState<HolooProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const [sideGroups, setSideGroups] = useState<HGroup[]>([]);
  const [prefixes, setPrefixes] = useState<{ prefix: string; sample: string; count: number }[]>([]);
  const [prefixMap, setPrefixMap] = useState<Record<string, string>>({});
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    invalidCount: number;
    note: string;
    results: { prefix: string; valid: boolean; sideGroupName: string | null }[];
  } | null>(null);

  async function verifyPrefixMap() {
    setVerifyBusy(true);
    try {
      const res = await api<{
        invalidCount: number;
        note: string;
        results: { prefix: string; valid: boolean; sideGroupName: string | null }[];
      }>('/api/holoo/prefix-map/verify');
      setVerifyResult(res);
      if (res.invalidCount === 0) toast.success(res.note);
      else toast.warning(res.note);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setVerifyBusy(false);
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<{ mappings: { sku: string; erpcode: string }[] }>(
        '/api/holoo/product-mappings',
      );
      setMappings(res.mappings || []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    (async () => {
      try {
        const pm = await api<{
          sideGroups: HGroup[];
          prefixes: { prefix: string; sample: string; count: number }[];
          map: Record<string, string>;
        }>('/api/holoo/prefix-map');
        setSideGroups(pm.sideGroups || []);
        setPrefixes(pm.prefixes || []);
        setPrefixMap(pm.map || {});
      } catch {
        /* ignore */
      }
    })();
  }, []);

  async function savePrefix(prefix: string, erp: string) {
    setPrefixMap((m) => {
      const next = { ...m };
      if (erp) next[prefix] = erp;
      else delete next[prefix];
      return next;
    });
    try {
      await api('/api/holoo/prefix-map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix, erpcode: erp }),
      });
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function batchSend() {
    if (
      !window.confirm(
        'کالاهای فعالِ دارای بارکد را دسته‌ای در هلو می‌سازد/به‌روزرسانی می‌کند ' +
          '(قیمت؛ بدون ارسال موجودی سایت). پیشوندهای وصل‌نشده رد می‌شوند. ادامه می‌دهید؟',
      )
    )
      return;
    setBatchBusy(true);
    setBatchProgress(null);
    try {
      const LIMIT = 2000;
      const rows: {
        ref: string;
        barcode: string;
        name: string;
        status: string;
        erpcode: string | null;
        sitePrice: number;
      }[] = [];
      for (let skip = 0; ; skip += LIMIT) {
        const rec = await api<{
          rows: typeof rows;
        }>(`/api/holoo/products/reconcile?status=all&limit=${LIMIT}&skip=${skip}`);
        rows.push(...(rec.rows || []));
        if ((rec.rows || []).length < LIMIT) break;
      }
      // Skip products already in sync; only create missing and update mismatched.
      const targets = rows.filter((r) => r.status !== 'ok');
      if (!targets.length) {
        toast.info('همه‌ی کالاها از قبل با هلو هماهنگ‌اند.');
        return;
      }
      const items = targets.map((r) => ({
        ref: r.ref,
        barcode: r.barcode,
        name: r.name,
        sellprice: r.sitePrice,
        erpcode: r.erpcode ?? undefined,
      }));

      // 2) Send in small chunks so no single request can hit a 504.
      const CHUNK = 5;
      let done = 0,
        succeeded = 0,
        failed = 0;
      setBatchProgress({ done: 0, total: items.length });
      for (let i = 0; i < items.length; i += CHUNK) {
        const chunk = items.slice(i, i + CHUNK);
        try {
          const res = await api<{ succeeded: number; failed: number }>(
            '/api/holoo/products/batch',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ items: chunk }),
            },
          );
          succeeded += res.succeeded || 0;
          failed += res.failed || 0;
        } catch {
          failed += chunk.length;
        }
        done += chunk.length;
        setBatchProgress({ done, total: items.length });
      }
      toast.success(
        `${succeeded.toLocaleString('fa-IR')} موفق، ${failed.toLocaleString('fa-IR')} خطا (از ${items.length.toLocaleString('fa-IR')} کالای نیازمند ارسال)`,
      );
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBatchBusy(false);
      setBatchProgress(null);
    }
  }

  async function autoMap() {
    setAutoBusy(true);
    try {
      let checked = 0;
      let matched = 0;
      let remaining = 0;
      let note: string | undefined;
      do {
        const res = await api<{
          checked: number;
          matched: number;
          remaining: number;
          note?: string;
        }>('/api/holoo/product-mappings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ auto: true }),
        });
        checked += res.checked || 0;
        matched += res.matched || 0;
        remaining = res.remaining || 0;
        note = res.note || note;
      } while (remaining > 0);
      const summary = `${matched.toLocaleString('fa-IR')} از ${checked.toLocaleString('fa-IR')} کالا نگاشت شد. باقی‌مانده: ${remaining.toLocaleString('fa-IR')}`;
      if (matched === 0 && note) toast.warning(`${summary} — ${note}`);
      else toast.success(summary);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setAutoBusy(false);
    }
  }

  async function searchHoloo() {
    if (!holooCode.trim()) return;
    setSearching(true);
    try {
      const res = await api<{ products: HolooProduct[] }>(
        `/api/holoo/products?code=${encodeURIComponent(holooCode.trim())}`,
      );
      setFound(res.products || []);
      if (!res.products?.length) toast.info('کالایی با این کد در هلو یافت نشد.');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSearching(false);
    }
  }

  async function assign(erpcode: string) {
    if (!sku.trim()) {
      toast.error('ابتدا SKU سایت را وارد کنید');
      return;
    }
    try {
      await api('/api/holoo/product-mappings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sku: sku.trim(), erpcode }),
      });
      toast.success(`نگاشت ذخیره شد: ${sku.trim()} → ${erpcode}`);
      setSku('');
      setHolooCode('');
      setFound([]);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function remove(s: string) {
    try {
      await api(`/api/holoo/product-mappings?sku=${encodeURIComponent(s)}`, { method: 'DELETE' });
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  return {
    mappings,
    setMappings,
    loading,
    setLoading,
    autoBusy,
    setAutoBusy,
    batchBusy,
    setBatchBusy,
    batchProgress,
    setBatchProgress,
    sku,
    setSku,
    holooCode,
    setHolooCode,
    found,
    setFound,
    searching,
    setSearching,
    sideGroups,
    setSideGroups,
    prefixes,
    setPrefixes,
    prefixMap,
    setPrefixMap,
    verifyBusy,
    setVerifyBusy,
    verifyResult,
    setVerifyResult,
    verifyPrefixMap,
    load,
    savePrefix,
    batchSend,
    autoMap,
    searchHoloo,
    assign,
    remove,
  };
}
