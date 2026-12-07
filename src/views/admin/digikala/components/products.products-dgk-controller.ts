import Orderly from '@/components/orderly';
import { RefreshButton } from '@/components/refresh';
import { DgkProductsResponse } from '@/services/digikala/products';
import { Get } from '@/services/http/client';
import {
  Box,
  Alert,
  Button,
  Checkbox,
  Chip,
  Container,
  LinearProgress,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Skeleton,
} from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import Link from 'next/link';
import { useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import Variant from './variant';
import { CategoryListItem } from '../../catalog/categories';
import axios from 'axios';
import CompareDgkVariants from './compare-variants';
import BecomeSellerDialog from './become-seller-dialog';
import BulkBecomeSellerDialog, { type BulkProduct } from './bulk-become-seller-dialog';
import { REQUEST_TIMEOUT_MS, getJsonWithRetry } from './products-helpers';
import {
  getCachedProductDependencies,
  setCachedProductDependencies,
} from './products-dependencies-cache';

export function useProductsDgkController({ vendorId }: { vendorId: string }) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<DgkProductsResponse>();
  const [categories, setCategories] = useState<CategoryListItem[]>();
  const [types, setTypes] = useState<any[]>();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  // Documented `search[moderation_status]`. The API used to be called with a
  // hardcoded `approved`, so draft/in-review products never appeared.
  const [moderationStatus, setModerationStatus] = useState('approved');
  const deferredQuery = useDeferredValue(query);
  const [error, setError] = useState<string | null>(null);

  // When searching, the backend now searches locally in this vendor's products
  // (not globally across all Digikala). So we pass the search term to the API.
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [recentlyMatched, setRecentlyMatched] = useState<Record<number, number>>({});
  const requestSeqRef = useRef(0);

  // Bulk-transfer selection (product_id → title) and dialog visibility.
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [bulkOpen, setBulkOpen] = useState(false);

  const attachEligibility = useCallback(
    async (next: DgkProductsResponse) => {
      const items = Array.isArray(next?.data?.items) ? next.data.items : [];
      const productIds = items
        .map((item) => Number(item.product_id))
        .filter((id) => Number.isFinite(id) && id > 0);

      if (!productIds.length) return next;

      setEligibilityLoading(true);
      try {
        const eligibilityItems = await getJsonWithRetry<{
          items?: Record<string, unknown>;
        }>(
          `/api/digikala/products/eligibility?vendorId=${encodeURIComponent(vendorId)}&productIds=${productIds.join(',')}`,
          AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          1,
        ).then((res) => res?.items ?? {});

        return {
          ...next,
          data: {
            ...next.data,
            items: items.map((item) => ({
              ...item,
              importEligibility:
                eligibilityItems[String(item.product_id)] ?? item.importEligibility ?? null,
            })),
          },
        } as DgkProductsResponse;
      } catch {
        return next;
      } finally {
        setEligibilityLoading(false);
      }
    },
    [vendorId],
  );

  const markRecentlyMatched = useCallback(
    (previous: DgkProductsResponse | undefined, items: any[]) => {
      if (!previous?.data?.items?.length) return;
      const prevMap = new Map<number, boolean>();
      previous.data.items.forEach((item) => {
        prevMap.set(Number(item.product_id), Boolean(item.isMatch));
      });

      const newMarks: Record<number, number> = {};
      items.forEach((item) => {
        const productId = Number(item.product_id);
        if (!Number.isFinite(productId)) return;
        if (item.isMatch && !prevMap.get(productId)) {
          newMarks[productId] = Date.now() + 30_000;
        }
      });

      if (Object.keys(newMarks).length) {
        setRecentlyMatched((prev) => ({ ...prev, ...newMarks }));
      }
    },
    [],
  );

  const handleLoadProducts = useCallback(async () => {
    const requestSeq = requestSeqRef.current + 1;
    requestSeqRef.current = requestSeq;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    setLoading(true);
    setError(null);

    try {
      const serverQuery = deferredQuery.trim();
      const params = new URLSearchParams({
        vendorId,
        page: String(page),
      });
      if (serverQuery) {
        params.set('q', serverQuery);
      }
      if (moderationStatus !== 'approved') {
        params.set('moderationStatus', moderationStatus);
      }

      const res = await getJsonWithRetry<DgkProductsResponse>(
        `/api/digikala/products?${params.toString()}`,
        controller.signal,
      );
      if (requestSeqRef.current !== requestSeq) return;
      const baseItems = Array.isArray(res?.data?.items) ? res.data.items : [];

      setResponse((previous) => {
        markRecentlyMatched(previous, baseItems);
        return res;
      });
      setLastUpdatedAt(Date.now());
      setLoading(false);

      const next = await attachEligibility(res);
      if (requestSeqRef.current !== requestSeq) return;
      setResponse((current) => {
        if (!current || current !== res) return current;
        return next;
      });
    } catch (error) {
      if (!controller.signal.aborted) {
        setError('خطا در بارگیری کالاهای دیجی‌کالا');
        toast.error('خطا در بارگیری کالاهای دیجی‌کالا');
      } else {
        setError('دریافت کالاهای دیجی‌کالا طولانی شد؛ دوباره تلاش کنید.');
        toast.warning('دریافت کالاهای دیجی‌کالا طولانی شد؛ دوباره تلاش کنید.');
      }
      setLoading(false);
    } finally {
      window.clearTimeout(timeout);
    }
  }, [attachEligibility, markRecentlyMatched, vendorId, page, deferredQuery, moderationStatus]);

  const handleLoadDependencies = useCallback(async () => {
    const now = Date.now();
    const cachedDependencies = getCachedProductDependencies();
    if (cachedDependencies && cachedDependencies.expiresAt > now) {
      setCategories(cachedDependencies.categories);
      setTypes(cachedDependencies.types);
      return;
    }

    try {
      const [categoriesRes, typesRes] = await Promise.all([
        axios.get('/api/admin/catalog/categories'),
        axios.get('/api/catalog/product-types'),
      ]);
      const next = {
        categories: categoriesRes.data.categories,
        types: typesRes.data.productTypes,
        expiresAt: now + 5 * 60 * 1000,
      };
      setCachedProductDependencies(next);
      setCategories(next.categories);
      setTypes(next.types);
    } catch {
      toast.error('خطا در بارگیری دسته‌بندی‌ها یا انواع کالا');
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    await handleLoadProducts();
  }, [handleLoadProducts]);

  useEffect(() => {
    void handleLoadProducts();
  }, [handleLoadProducts]);

  useEffect(() => {
    handleLoadDependencies();
  }, [handleLoadDependencies]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setRecentlyMatched((prev) => {
        const next: Record<number, number> = {};
        Object.entries(prev).forEach(([key, until]) => {
          if (until > now) next[Number(key)] = until;
        });
        return next;
      });
    }, 5_000);
    return () => clearInterval(timer);
  }, []);

  const displayedItems = response?.data?.items ?? [];

  const selectableIds = displayedItems
    .map((it) => Number(it.product_id))
    .filter((id) => Number.isFinite(id) && id > 0);
  const selectedIds = Object.keys(selected).map(Number);
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selected[id]);
  const someSelected = selectableIds.some((id) => selected[id]);

  function toggleOne(id: number, title: string, checked: boolean) {
    setSelected((prev) => {
      const next = { ...prev };
      if (checked) next[id] = title;
      else delete next[id];
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelected((prev) => {
      const next = { ...prev };
      for (const it of displayedItems) {
        const id = Number(it.product_id);
        if (!Number.isFinite(id) || id <= 0) continue;
        if (checked) next[id] = String(it.title ?? `کالا ${id}`);
        else delete next[id];
      }
      return next;
    });
  }

  const bulkProducts: BulkProduct[] = selectedIds.map((id) => ({
    product_id: id,
    title: selected[id],
  }));
  const isLocalFallback =
    (response as (DgkProductsResponse & { meta?: { source?: string } }) | undefined)?.meta
      ?.source === 'local';

  return {
    vendorId,
    moderationStatus,
    setModerationStatus,
    loading,
    setLoading,
    response,
    setResponse,
    categories,
    setCategories,
    types,
    setTypes,
    page,
    setPage,
    query,
    setQuery,
    deferredQuery,
    error,
    setError,
    lastUpdatedAt,
    setLastUpdatedAt,
    eligibilityLoading,
    setEligibilityLoading,
    recentlyMatched,
    setRecentlyMatched,
    requestSeqRef,
    selected,
    setSelected,
    bulkOpen,
    setBulkOpen,
    attachEligibility,
    markRecentlyMatched,
    handleLoadProducts,
    handleLoadDependencies,
    handleRefresh,
    displayedItems,
    selectableIds,
    selectedIds,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    bulkProducts,
    isLocalFallback,
  };
}
