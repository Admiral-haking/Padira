'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest } from '@/utils/axios-request';
import {
  CUSTOM_PRESET_ID,
  DEFAULT_ORDER_LABEL_SETTINGS,
  ORDER_LABEL_PRESETS,
  ORDER_SETTINGS_STORAGE_KEY,
} from './label-presets';
import { clampBarcodeHeightMm } from './label-constraints';
import { buildOrderPrintDocument } from './order-label-markup';
import { downloadLabelDocument, printLabelDocument } from './label-print';
import type {
  LabelLayout,
  LabelSenderInfo,
  OrderLabelSearchResponse,
  OrderLabelSettings,
  OrderLabelRow,
  OrderQueueItem,
} from './labels-types';

const EMPTY_SENDER: LabelSenderInfo = { storeName: '' };

async function fetchOrders(url: string): Promise<OrderLabelSearchResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(String(payload?.error ?? 'دریافت سفارش‌ها ناموفق بود.'));
  }
  return response.json() as Promise<OrderLabelSearchResponse>;
}

function loadSettings(): OrderLabelSettings {
  if (typeof window === 'undefined') return DEFAULT_ORDER_LABEL_SETTINGS;
  try {
    const raw = window.localStorage.getItem(ORDER_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_ORDER_LABEL_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<OrderLabelSettings>;
    const layout = { ...DEFAULT_ORDER_LABEL_SETTINGS.layout, ...(parsed.layout ?? {}) };
    const storedHeight = Number(parsed.barcodeHeightMm);
    return {
      ...DEFAULT_ORDER_LABEL_SETTINGS,
      ...parsed,
      layout,
      fields: { ...DEFAULT_ORDER_LABEL_SETTINGS.fields, ...(parsed.fields ?? {}) },
      barcodeHeightMm: clampBarcodeHeightMm(
        layout,
        Number.isFinite(storedHeight) ? storedHeight : DEFAULT_ORDER_LABEL_SETTINGS.barcodeHeightMm,
      ),
    };
  } catch {
    return DEFAULT_ORDER_LABEL_SETTINGS;
  }
}

export function useOrderLabelsController() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [pendingOnly, setPendingOnly] = useState(true);
  const [queue, setQueue] = useState<OrderQueueItem[]>([]);
  const [settings, setSettings] = useState<OrderLabelSettings>(DEFAULT_ORDER_LABEL_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    setSettings(loadSettings());
    setSettingsReady(true);
  }, []);
  useEffect(() => {
    if (typeof window === 'undefined' || !settingsReady) return;
    window.localStorage.setItem(ORDER_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }, [settings, settingsReady]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const url = useMemo(() => {
    const params = new URLSearchParams({ limit: '25' });
    if (debouncedQuery) params.set('q', debouncedQuery);
    if (pendingOnly) params.set('pendingOnly', '1');
    return `/api/admin/labels/orders?${params.toString()}`;
  }, [debouncedQuery, pendingOnly]);

  const { data, error, isLoading, isValidating, mutate } = useRequestCache(url, fetchOrders, {
    keepPreviousData: true,
    revalidateOnFocus: false,
  });

  const results = useMemo(() => data?.items ?? [], [data]);
  const sender = data?.sender ?? EMPTY_SENDER;
  const queuedIds = useMemo(() => new Set(queue.map((entry) => entry.order.orderId)), [queue]);

  const addToQueue = useCallback((order: OrderLabelRow, copies = 1) => {
    setQueue((current) => {
      const index = current.findIndex((entry) => entry.order.orderId === order.orderId);
      if (index === -1) return [...current, { order, copies }];
      const next = [...current];
      next[index] = { order, copies: next[index].copies + copies };
      return next;
    });
  }, []);

  const addAll = useCallback(
    (orders: OrderLabelRow[]) => {
      if (!orders.length) return;
      orders.forEach((order) => addToQueue(order, 1));
      toast.success(`${orders.length} سفارش به صف چاپ اضافه شد.`);
    },
    [addToQueue],
  );

  const setCopies = useCallback((orderId: string, copies: number) => {
    setQueue((current) =>
      current.map((entry) =>
        entry.order.orderId === orderId
          ? { ...entry, copies: Math.max(1, Math.min(99, Math.floor(copies) || 1)) }
          : entry,
      ),
    );
  }, []);

  const removeFromQueue = useCallback((orderId: string) => {
    setQueue((current) => current.filter((entry) => entry.order.orderId !== orderId));
  }, []);

  const clearQueue = useCallback(() => setQueue([]), []);

  const updateSettings = useCallback((patch: Partial<OrderLabelSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  const updateLayout = useCallback((patch: Partial<LabelLayout>) => {
    setSettings((current) => {
      const layout = { ...current.layout, ...patch };
      return {
        ...current,
        presetId: CUSTOM_PRESET_ID,
        layout,
        barcodeHeightMm: clampBarcodeHeightMm(layout, current.barcodeHeightMm),
      };
    });
  }, []);

  /** Switching roll/sheet changes the page the printer is asked for. */
  const setLayoutMode = useCallback((mode: LabelLayout['mode']) => {
    setSettings((current) => {
      if (current.layout.mode === mode) return current;
      const layout: LabelLayout = { ...current.layout, mode };
      if (mode === 'sheet') {
        layout.pageWidthMm = layout.pageWidthMm ?? 210;
        layout.pageHeightMm = layout.pageHeightMm ?? 297;
      }
      return { ...current, presetId: CUSTOM_PRESET_ID, layout };
    });
  }, []);

  const applyPreset = useCallback((presetId: string) => {
    const preset = ORDER_LABEL_PRESETS.find((entry) => entry.id === presetId);
    if (!preset) return;
    setSettings((current) => {
      const layout = { ...preset.layout };
      return {
        ...current,
        presetId,
        layout,
        barcodeHeightMm: clampBarcodeHeightMm(layout, current.barcodeHeightMm),
      };
    });
  }, []);

  const toggleField = useCallback((key: keyof OrderLabelSettings['fields'], value: boolean) => {
    setSettings((current) => ({ ...current, fields: { ...current.fields, [key]: value } }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings({
      ...DEFAULT_ORDER_LABEL_SETTINGS,
      layout: { ...DEFAULT_ORDER_LABEL_SETTINGS.layout },
      fields: { ...DEFAULT_ORDER_LABEL_SETTINGS.fields },
    });
    toast.success('تنظیمات بارنامه به حالت پیش‌فرض برگشت.');
  }, []);

  const expanded = useMemo(() => {
    const out: OrderLabelRow[] = [];
    queue.forEach(({ order, copies }) => {
      for (let i = 0; i < Math.max(1, copies); i += 1) out.push(order);
    });
    return out;
  }, [queue]);

  /** Orders with no delivery address cannot become a parcel label. */
  const issues = useMemo(
    () =>
      queue
        .filter((entry) => !entry.order.recipient.address || !entry.order.recipient.name)
        .map((entry) => entry.order),
    [queue],
  );

  const print = useCallback(async () => {
    if (!expanded.length) {
      toast.error('صف چاپ سفارش خالی است.');
      return;
    }
    setPrinting(true);
    try {
      await printLabelDocument(buildOrderPrintDocument(expanded, sender, settings));
    } finally {
      setPrinting(false);
    }
  }, [expanded, sender, settings]);

  const downloadHtml = useCallback(() => {
    if (!expanded.length) {
      toast.error('صف چاپ سفارش خالی است.');
      return;
    }
    downloadLabelDocument(buildOrderPrintDocument(expanded, sender, settings), 'order-labels.html');
    toast.success('فایل لیبل سفارش‌ها ذخیره شد.');
  }, [expanded, sender, settings]);

  return {
    query,
    setQuery,
    pendingOnly,
    setPendingOnly,
    results,
    sender,
    total: data?.total ?? 0,
    error,
    isLoading,
    isValidating,
    refresh: () => mutate(),
    queue,
    queuedIds,
    addToQueue,
    addAll,
    setCopies,
    removeFromQueue,
    clearQueue,
    settings,
    updateSettings,
    updateLayout,
    setLayoutMode,
    applyPreset,
    toggleField,
    resetSettings,
    expanded,
    totalLabels: expanded.length,
    issues,
    printing,
    print,
    downloadHtml,
  };
}
