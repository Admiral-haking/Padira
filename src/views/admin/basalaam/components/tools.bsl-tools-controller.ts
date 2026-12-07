'use client';
import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'sonner';
import { Get, POST, DELETE } from '@/services/http/client';
import { fa, Section } from './tools';

export function useBslToolsController({ vendorId }: { vendorId: string }) {
  // ── Order stats ──
  const [stats, setStats] = useState<{
    total: number;
    byStatus: Record<string, number>;
    derived: boolean;
  } | null>(null);
  const [statsBusy, setStatsBusy] = useState(false);
  function loadStats() {
    setStatsBusy(true);
    Get(`/api/basalaam/stats?vendorId=${encodeURIComponent(vendorId)}`)
      .then(setStats)
      .catch((e) => toast.error(e?.message || 'خطا در دریافت آمار'))
      .finally(() => setStatsBusy(false));
  }

  // ── Search ──
  const [q, setQ] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  function runSearch() {
    if (!q.trim()) return;
    setSearchBusy(true);
    Get(`/api/basalaam/search?q=${encodeURIComponent(q.trim())}`)
      .then((res) => setResults(Array.isArray(res) ? res : (res?.products ?? [])))
      .catch((e) => toast.error(e?.message || 'خطا در جست‌وجو'))
      .finally(() => setSearchBusy(false));
  }

  // ── Discount ──
  const [discIds, setDiscIds] = useState('');
  const [discPercent, setDiscPercent] = useState('');
  const [discBusy, setDiscBusy] = useState(false);
  // Product picker for discounts (search linked Basalam products, select by id).
  const [prodQ, setProdQ] = useState('');
  const [prodBusy, setProdBusy] = useState(false);
  const [products, setProducts] = useState<any[]>([]);
  const [picked, setPicked] = useState<Record<number, string>>({});
  function loadProducts() {
    setProdBusy(true);
    Get(
      `/api/basalaam/products?vendorId=${encodeURIComponent(vendorId)}&q=${encodeURIComponent(prodQ.trim())}`,
    )
      .then((res) => setProducts(res?.items ?? []))
      .catch((e) => toast.error(e?.message || 'خطا در بارگیری محصولات'))
      .finally(() => setProdBusy(false));
  }
  function togglePick(id: number, name: string) {
    setPicked((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = name;
      return next;
    });
  }
  function parseIds() {
    const manual = discIds
      .split(/[,\s]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    return Array.from(new Set([...Object.keys(picked).map(Number), ...manual]));
  }
  function applyDiscount() {
    const product_ids = parseIds();
    const discount_percent = Number(discPercent);
    if (!product_ids.length || !discount_percent) {
      toast.error('شناسهٔ محصول و درصد تخفیف لازم است');
      return;
    }
    setDiscBusy(true);
    POST('/api/basalaam/discount', { vendorId, product_ids, discount_percent })
      .then(() => toast.success('تخفیف اعمال شد'))
      .catch((e) => toast.error(e?.message || 'خطا در اعمال تخفیف'))
      .finally(() => setDiscBusy(false));
  }
  function removeDiscount() {
    const product_ids = parseIds();
    if (!product_ids.length) {
      toast.error('شناسهٔ محصول لازم است');
      return;
    }
    setDiscBusy(true);
    DELETE('/api/basalaam/discount', {}, { vendorId, product_ids })
      .then(() => toast.success('تخفیف حذف شد'))
      .catch((e) => toast.error(e?.message || 'خطا در حذف تخفیف'))
      .finally(() => setDiscBusy(false));
  }

  // ── Webhook ──
  const [events, setEvents] = useState<any[]>([]);
  const [selectedEvents, setSelectedEvents] = useState<number[]>([]);
  const [hookBusy, setHookBusy] = useState(false);
  const [hooks, setHooks] = useState<any[]>([]);
  function loadEvents() {
    setHookBusy(true);
    Get(`/api/basalaam/webhooks?vendorId=${encodeURIComponent(vendorId)}&kind=events`)
      .then((res) => setEvents(Array.isArray(res) ? res : (res?.data ?? [])))
      .catch((e) => toast.error(e?.message || 'خطا در دریافت رویدادها'))
      .finally(() => setHookBusy(false));
  }
  function loadHooks() {
    setHookBusy(true);
    Get(`/api/basalaam/webhooks?vendorId=${encodeURIComponent(vendorId)}&kind=list`)
      .then((res) => setHooks(Array.isArray(res) ? res : (res?.data ?? [])))
      .catch((e) => toast.error(e?.message || 'خطا در دریافت وب‌هوک‌ها'))
      .finally(() => setHookBusy(false));
  }
  function deleteHook(webhook_id: number) {
    setHookBusy(true);
    DELETE('/api/basalaam/webhooks', {}, { vendorId, webhook_id })
      .then(() => {
        toast.success('وب‌هوک حذف شد');
        setHooks((prev) => prev.filter((h) => Number(h.id ?? h.webhook_id) !== webhook_id));
      })
      .catch((e) => toast.error(e?.message || 'خطا در حذف وب‌هوک'))
      .finally(() => setHookBusy(false));
  }
  function setupWebhook() {
    if (!selectedEvents.length) {
      toast.error('حداقل یک رویداد را انتخاب کنید');
      return;
    }
    setHookBusy(true);
    POST('/api/basalaam/webhooks', { vendorId, event_ids: selectedEvents })
      .then((res) => toast.success(`وب‌هوک روی ${res?.receiverUrl || 'گیرنده'} راه‌اندازی شد`))
      .catch((e) => toast.error(e?.message || 'خطا در راه‌اندازی وب‌هوک'))
      .finally(() => setHookBusy(false));
  }

  return {
    vendorId,
    stats,
    setStats,
    statsBusy,
    setStatsBusy,
    loadStats,
    q,
    setQ,
    searchBusy,
    setSearchBusy,
    results,
    setResults,
    runSearch,
    discIds,
    setDiscIds,
    discPercent,
    setDiscPercent,
    discBusy,
    setDiscBusy,
    prodQ,
    setProdQ,
    prodBusy,
    setProdBusy,
    products,
    setProducts,
    picked,
    setPicked,
    loadProducts,
    togglePick,
    parseIds,
    applyDiscount,
    removeDiscount,
    events,
    setEvents,
    selectedEvents,
    setSelectedEvents,
    hookBusy,
    setHookBusy,
    hooks,
    setHooks,
    loadEvents,
    loadHooks,
    deleteHook,
    setupWebhook,
  };
}
