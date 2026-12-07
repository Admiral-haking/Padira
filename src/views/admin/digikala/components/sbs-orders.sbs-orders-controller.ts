'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { dgkGet, dgkRequest } from './dgk-proxy';
import {
  DEFAULT_SBS_FILTERS,
  type SbsFilters,
  type SbsOrderItem,
  type SbsShipmentDetail,
} from './sbs-orders-types';

export interface SbsStatistics {
  shipments_per_day?: Record<string, number>;
  latest_shipment_diff?: number;
}

/**
 * `GET /ship-by-seller-orders` — orders the seller ships itself.
 *
 * Every write below is driven by data the API itself returns: the shipment detail
 * carries `nextStatus`, `verificationCode`, the rejection option lists and the
 * failed-delivery options, so nothing here guesses an enum.
 */
export function useSbsOrdersController({ vendorId }: { vendorId: string }) {
  const [filters, setFilters] = useState<SbsFilters>(DEFAULT_SBS_FILTERS);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<SbsOrderItem[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState<SbsStatistics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const [detail, setDetail] = useState<SbsShipmentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [timeScopes, setTimeScopes] = useState<{ id?: number; text?: string }[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const query = useMemo(() => {
    const params: Record<string, string | number | boolean> = {
      page,
      size: 50,
      sort: 'order_date',
      order: 'desc',
    };
    if (filters.status) params['search[status]'] = filters.status;
    if (filters.provider) params['search[shipping_provider]'] = filters.provider;
    if (filters.search.trim()) params['search[search_term]'] = filters.search.trim();
    if (filters.criticalOnly) params['search[critical_only]'] = true;
    if (filters.includePast) params['search[past]'] = true;
    return params;
  }, [page, filters]);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    Promise.allSettled([
      dgkGet<{ data?: { data?: { items?: SbsOrderItem[]; pager?: Record<string, number> } } }>(
        vendorId,
        'ship-by-seller-orders',
        { query, signal: ctrl.signal },
      ),
      dgkGet<{ data?: { data?: SbsStatistics } }>(vendorId, 'ship-by-seller-orders/statistics', {
        signal: ctrl.signal,
      }),
    ])
      .then(([list, statistics]) => {
        if (list.status === 'fulfilled') {
          const data = list.value?.data?.data ?? {};
          const rows = Array.isArray(data.items) ? data.items : [];
          setItems(rows);
          setTotalRows(Number(data.pager?.total_rows ?? rows.length));
          setTotalPages(Math.max(1, Number(data.pager?.total_pages ?? 1)));
        } else {
          const reason = list.reason as Error;
          if (reason?.name !== 'AbortError') {
            setError(reason?.message ?? 'خطا در بارگیری مرسولات SBS');
            toast.error('خطا در بارگیری مرسولات ارسال توسط فروشنده');
          }
        }
        if (statistics.status === 'fulfilled') {
          setStats((statistics.value?.data?.data ?? null) as SbsStatistics);
        }
      })
      .finally(() => {
        if (abortRef.current === ctrl) setLoading(false);
      });
  }

  useEffect(load, [vendorId, query]);
  useEffect(() => () => abortRef.current?.abort(), []);

  function updateFilter<K extends keyof SbsFilters>(key: K, value: SbsFilters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  }

  async function openShipment(shipmentId: number) {
    setDetailLoading(true);
    setDetail(null);
    setTimeScopes([]);
    try {
      const json = await dgkGet<{ data?: { data?: SbsShipmentDetail } }>(
        vendorId,
        `ship-by-seller-orders/${shipmentId}`,
      );
      const data = (json?.data?.data ?? null) as SbsShipmentDetail | null;
      setDetail(data);
      if (data?.isFailedDeliveryButtonActive) {
        const scopes = await dgkGet<{
          data?: { data?: { timescopes?: { id?: number; text?: string }[] } };
        }>(vendorId, `ship-by-seller-orders/failed-delivery/time-scopes/${shipmentId}`).catch(
          () => null,
        );
        setTimeScopes(scopes?.data?.data?.timescopes ?? []);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در بارگیری جزئیات مرسوله');
    } finally {
      setDetailLoading(false);
    }
  }

  async function act(path: string, body: Record<string, unknown>, message: string) {
    setBusy(true);
    try {
      const json = await dgkRequest<{ data?: { data?: { message?: string } } }>(
        vendorId,
        'POST',
        path,
        { body },
      );
      toast.success(json?.data?.data?.message ?? message);
      setDetail(null);
      load();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در انجام عملیات');
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** PUT /ship-by-seller-orders/update-status */
  async function updateStatus(newStatus: string, verificationCode?: string) {
    if (!detail?.shipmentId) return false;
    setBusy(true);
    try {
      const json = await dgkRequest<{ data?: { data?: { message?: string } } }>(
        vendorId,
        'PUT',
        'ship-by-seller-orders/update-status',
        {
          body: {
            order_shipment_id: detail.shipmentId,
            new_status: newStatus,
            ...(verificationCode ? { verification_code: Number(verificationCode) } : {}),
          },
        },
      );
      toast.success(json?.data?.data?.message ?? 'وضعیت مرسوله تغییر کرد');
      setDetail(null);
      load();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در تغییر وضعیت');
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** POST /ship-by-seller-orders/batch-update-status */
  async function batchUpdateStatus(newStatus: string) {
    if (!selected.size) return false;
    setBusy(true);
    try {
      const json = await dgkRequest<{ data?: { data?: { message?: string } } }>(
        vendorId,
        'POST',
        'ship-by-seller-orders/batch-update-status',
        { body: { order_shipment_ids: Array.from(selected), new_status: newStatus } },
      );
      toast.success(json?.data?.data?.message ?? 'وضعیت مرسولات انتخاب‌شده تغییر کرد');
      setSelected(new Set());
      load();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در تغییر وضعیت گروهی');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function toggleSelected(shipmentId: number, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(shipmentId);
      else next.delete(shipmentId);
      return next;
    });
  }

  return {
    vendorId,
    filters,
    updateFilter,
    page,
    setPage,
    items,
    totalRows,
    totalPages,
    stats,
    loading,
    error,
    busy,
    load,
    selected,
    setSelected,
    toggleSelected,
    detail,
    setDetail,
    detailLoading,
    timeScopes,
    openShipment,
    updateStatus,
    batchUpdateStatus,
    cancelShipment: (reasonId: number) =>
      act(
        'ship-by-seller-orders/cancel-shipment',
        { order_shipment_id: detail?.shipmentId, reason_id: reasonId },
        'مرسوله لغو شد',
      ),
    cancelItem: (itemId: number, reasonId: number, count: number) =>
      act(
        'ship-by-seller-orders/cancel-item',
        {
          order_shipment_id: detail?.shipmentId,
          item_id: itemId,
          reason_id: reasonId,
          count,
        },
        'آیتم سفارش لغو شد',
      ),
    fullDelivered: (trackingCodes: string[]) =>
      act(
        'ship-by-seller-orders/full-delivered',
        { order_shipment_id: detail?.shipmentId, tracking_codes: trackingCodes },
        'تحویل کامل ثبت شد',
      ),
    failedDelivery: (reasonId: number, capacityId: number) =>
      act(
        'ship-by-seller-orders/failed-delivery',
        { order_shipment_id: detail?.shipmentId, reason_id: reasonId, capacity_id: capacityId },
        'عدم تحویل ثبت شد',
      ),
  };
}
