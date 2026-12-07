'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import useRequestCache from '@/hooks/use-request-cache';
import { useUrlNumberState, useUrlStringState } from '@/hooks/use-url-list-state';
import { axiosRequest } from '@/utils/axios-request';
import {
  CUSTOM_PRESET_ID,
  DEFAULT_LABEL_SETTINGS,
  DEFAULT_LABEL_ELEMENT_LAYOUTS,
  defaultLabelElementLayouts,
  LABEL_PRESETS,
  SETTINGS_STORAGE_KEY,
} from './label-presets';
import { buildPrintDocument, expandQueue, labelCodeIssue } from './label-markup';
import { clampBarcodeHeightMm } from './label-constraints';
import { useOrderLabelsController } from './order-labels-controller';
import { downloadLabelDocument, printLabelDocument } from './label-print';
import type {
  LabelLayout,
  LabelElementKey,
  LabelElementLayout,
  LabelLookupResponse,
  LabelQueueItem,
  LabelSearchResponse,
  LabelSettings,
  LabelVariantRow,
} from './labels-types';

async function fetchLabelRows(url: string): Promise<LabelSearchResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(String(payload?.error ?? 'دریافت فهرست کالاها ناموفق بود.'));
  }
  return response.json() as Promise<LabelSearchResponse>;
}

function loadSettings(): LabelSettings {
  if (typeof window === 'undefined') return DEFAULT_LABEL_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_LABEL_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<LabelSettings>;
    const layout = { ...DEFAULT_LABEL_SETTINGS.layout, ...(parsed.layout ?? {}) };
    const storedHeight = Number(parsed.barcodeHeightMm);
    return {
      ...DEFAULT_LABEL_SETTINGS,
      ...parsed,
      layout,
      fields: { ...DEFAULT_LABEL_SETTINGS.fields, ...(parsed.fields ?? {}) },
      barcodeHeightMm: clampBarcodeHeightMm(
        layout,
        Number.isFinite(storedHeight) ? storedHeight : DEFAULT_LABEL_SETTINGS.barcodeHeightMm,
      ),
      elementLayouts: (Object.keys(DEFAULT_LABEL_ELEMENT_LAYOUTS) as LabelElementKey[]).reduce(
        (layouts, key) => {
          layouts[key] = {
            ...DEFAULT_LABEL_ELEMENT_LAYOUTS[key],
            ...(parsed.elementLayouts?.[key] ?? {}),
          };
          return layouts;
        },
        {} as Record<LabelElementKey, LabelElementLayout>,
      ),
    };
  } catch {
    return DEFAULT_LABEL_SETTINGS;
  }
}

export function useLabelsController() {
  const [tab, setTab] = useState<'print' | 'orders' | 'scanner'>('print');
  const orders = useOrderLabelsController();
  const [query, setQuery] = useUrlStringState<string>('q', { defaultValue: '' });
  const [page, setPage] = useUrlNumberState('page');
  // The API paginates whole products (not arbitrary variants), so no colour or
  // size gets split from the accordion that represents its product.
  // Keep the picker readable: each product expands into several variant rows.
  const pageSize = 4;
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [onlyWithBarcodeParam, setOnlyWithBarcodeParam] = useUrlStringState<'0' | '1'>('barcode', {
    defaultValue: '0',
    validate: (value): value is '0' | '1' => value === '0' || value === '1',
  });
  const onlyWithBarcode = onlyWithBarcodeParam === '1';
  const setOnlyWithBarcode = useCallback(
    (value: boolean) => setOnlyWithBarcodeParam(value ? '1' : '0'),
    [setOnlyWithBarcodeParam],
  );
  const [queue, setQueue] = useState<LabelQueueItem[]>([]);
  const [settings, setSettings] = useState<LabelSettings>(DEFAULT_LABEL_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);
  const [printing, setPrinting] = useState(false);
  const didDebounceQuery = useRef(false);

  // Settings are read after mount so the server and first client render agree.
  useEffect(() => {
    setSettings(loadSettings());
    setSettingsReady(true);
  }, []);
  useEffect(() => {
    // Do not let the server-safe defaults overwrite the operator's saved
    // settings during the first effect pass.
    if (typeof window === 'undefined' || !settingsReady) return;
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }, [settings, settingsReady]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      if (didDebounceQuery.current) setPage(1);
      else didDebounceQuery.current = true;
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query, setPage]);

  // The store logo lives in site settings, not in label settings, so it is
  // mirrored in whenever it loads — the operator never types a media id. The
  // store name is only *filled in*: a name typed on the label wins, otherwise
  // every refetch of the orders list would overwrite it.
  const senderLogoId = orders.sender.logoMediaId;
  const senderStoreName = orders.sender.storeName?.trim();
  useEffect(() => {
    if (!senderLogoId && !senderStoreName) return;
    setSettings((current) => {
      const nextLogo = senderLogoId || current.logoMediaId;
      const nextName = current.storeName.trim() || senderStoreName || '';
      if (current.logoMediaId === nextLogo && current.storeName === nextName) return current;
      return { ...current, logoMediaId: nextLogo, storeName: nextName };
    });
  }, [senderLogoId, senderStoreName]);

  const searchUrl = useMemo(() => {
    const params = new URLSearchParams({ limit: String(pageSize), page: String(page) });
    if (debouncedQuery) params.set('q', debouncedQuery);
    if (onlyWithBarcode) params.set('hasBarcode', '1');
    return `/api/admin/labels/search?${params.toString()}`;
  }, [debouncedQuery, onlyWithBarcode, page]);

  const { data, error, isLoading, isValidating, mutate } = useRequestCache(
    searchUrl,
    fetchLabelRows,
    { keepPreviousData: false, revalidateOnFocus: false },
  );

  const results = useMemo(() => data?.items ?? [], [data]);
  const queuedIds = useMemo(() => new Set(queue.map((entry) => entry.item.variantId)), [queue]);

  const addToQueue = useCallback((item: LabelVariantRow, copies = 1) => {
    setQueue((current) => {
      const index = current.findIndex((entry) => entry.item.variantId === item.variantId);
      if (index === -1) return [...current, { item, copies }];
      const next = [...current];
      next[index] = { item, copies: next[index].copies + copies };
      return next;
    });
  }, []);

  const addManyToQueue = useCallback(
    (items: LabelVariantRow[]) => {
      if (!items.length) return;
      items.forEach((item) => addToQueue(item, 1));
      toast.success(`${items.length} قلم به صف چاپ اضافه شد.`);
    },
    [addToQueue],
  );

  const setCopies = useCallback((variantId: string, copies: number) => {
    setQueue((current) =>
      current.map((entry) =>
        entry.item.variantId === variantId
          ? { ...entry, copies: Math.max(1, Math.min(999, Math.floor(copies) || 1)) }
          : entry,
      ),
    );
  }, []);

  const removeFromQueue = useCallback((variantId: string) => {
    setQueue((current) => current.filter((entry) => entry.item.variantId !== variantId));
  }, []);

  const clearQueue = useCallback(() => setQueue([]), []);

  const updateSettings = useCallback((patch: Partial<LabelSettings>) => {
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
    const preset = LABEL_PRESETS.find((entry) => entry.id === presetId);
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

  const toggleField = useCallback((key: keyof LabelSettings['fields'], value: boolean) => {
    setSettings((current) => ({ ...current, fields: { ...current.fields, [key]: value } }));
  }, []);

  const setFreeLayout = useCallback((freeLayout: boolean) => {
    setSettings((current) => ({
      ...current,
      freeLayout,
      elementLayouts: current.elementLayouts ?? defaultLabelElementLayouts(),
    }));
  }, []);

  const updateElementLayout = useCallback(
    (key: LabelElementKey, patch: Partial<LabelElementLayout>) => {
      setSettings((current) => ({
        ...current,
        freeLayout: true,
        elementLayouts: {
          ...current.elementLayouts,
          [key]: {
            ...DEFAULT_LABEL_ELEMENT_LAYOUTS[key],
            ...(current.elementLayouts?.[key] ?? {}),
            ...patch,
          },
        },
      }));
    },
    [],
  );

  const resetElementLayouts = useCallback(() => {
    setSettings((current) => ({
      ...current,
      freeLayout: true,
      elementLayouts: defaultLabelElementLayouts(),
    }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings({
      ...DEFAULT_LABEL_SETTINGS,
      layout: { ...DEFAULT_LABEL_SETTINGS.layout },
      fields: { ...DEFAULT_LABEL_SETTINGS.fields },
      elementLayouts: defaultLabelElementLayouts(),
    });
    toast.success('تنظیمات لیبل به حالت پیش‌فرض برگشت.');
  }, []);

  const expanded = useMemo(() => expandQueue(queue), [queue]);
  const totalLabels = expanded.length;

  /** Rows whose chosen code cannot be encoded — surfaced before anything prints. */
  const issues = useMemo(
    () =>
      queue
        .map((entry) => ({ item: entry.item, issue: labelCodeIssue(entry.item, settings) }))
        .filter((entry): entry is { item: LabelVariantRow; issue: string } => Boolean(entry.issue)),
    [queue, settings],
  );

  const print = useCallback(async () => {
    if (!totalLabels) {
      toast.error('صف چاپ خالی است.');
      return;
    }
    setPrinting(true);
    try {
      await printLabelDocument(buildPrintDocument(expanded, settings));
    } finally {
      setPrinting(false);
    }
  }, [expanded, settings, totalLabels]);

  const downloadHtml = useCallback(() => {
    if (!totalLabels) {
      toast.error('صف چاپ خالی است.');
      return;
    }
    downloadLabelDocument(buildPrintDocument(expanded, settings), 'labels.html');
    toast.success('فایل لیبل‌ها ذخیره شد.');
  }, [expanded, settings, totalLabels]);

  const lookupCode = useCallback(async (code: string): Promise<LabelLookupResponse> => {
    const response = await axiosRequest(
      `/api/admin/labels/lookup?code=${encodeURIComponent(code)}`,
      { credentials: 'include' },
    );
    if (response.status === 404) return { item: null, code };
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(String(payload?.error ?? 'جست‌وجوی کد ناموفق بود.'));
    }
    return response.json() as Promise<LabelLookupResponse>;
  }, []);

  return {
    tab,
    setTab,
    orders,
    query,
    setQuery,
    onlyWithBarcode,
    setOnlyWithBarcode: (value: boolean) => {
      setOnlyWithBarcode(value);
      setPage(1);
    },
    page,
    setPage,
    pageSize,
    results,
    total: data?.total ?? 0,
    variantTotal: data?.variantTotal ?? 0,
    error,
    isLoading,
    isValidating,
    refresh: () => mutate(),
    queue,
    queuedIds,
    addToQueue,
    addManyToQueue,
    setCopies,
    removeFromQueue,
    clearQueue,
    settings,
    updateSettings,
    updateLayout,
    setLayoutMode,
    applyPreset,
    toggleField,
    setFreeLayout,
    updateElementLayout,
    resetElementLayouts,
    resetSettings,
    expanded,
    totalLabels,
    issues,
    printing,
    print,
    downloadHtml,
    lookupCode,
  };
}
