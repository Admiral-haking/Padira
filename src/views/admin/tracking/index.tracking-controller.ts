'use client';

import { axiosRequest } from '@/utils/axios-request';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  Grid,
  LinearProgress,
  List,
  ListItem,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  MenuItem,
  Pagination,
  Skeleton,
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
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ITRackServiceIdType, TrackingListResponse } from './type';
import { useRouter, useSearchParams } from 'next/navigation';
import { getTrackServiceLabel, TrackServiceIcon } from './utils/service-utils';
import { normalizeServiceAmount } from './utils/amount';
import { PageJumper } from '@/components/search/pagination';
import Orderly from '@/components/orderly';
import Link from 'next/link';
import { RefreshButton } from '@/components/refresh';
import SellMetrics from './components/metric';
import TrackingDetailsDialog from './components/TrackingDetailsDialog';
import { purple } from '@mui/material/colors';
import { PATCH } from '@/services/http/client';
import { buildShippingCopyText } from '@/orders/utils/shippingText';
import {
  dateFormatter,
  orderStatusLabels,
  statusToFa,
  trackingCodesOf,
  parseJalaliDateToIso,
  formatJalaliQueryDate,
  type IStatistic,
  colors,
  names,
  amounts,
} from './tracking-helpers';

export function useTrackingController() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const q = searchParams?.get('q') ?? '';
  const from = searchParams?.get('from') ?? '';
  const to = searchParams?.get('to') ?? '';
  const serviceId = searchParams?.get('serviceId') ?? '';
  const orderStatus = searchParams?.get('orderStatus') ?? '';
  const progressState = searchParams?.get('progressState') ?? '';
  const shippingServiceName = searchParams?.get('shippingServiceName') ?? '';
  const location = searchParams?.get('location') ?? '';
  const hasTrackingCode = searchParams?.get('hasTrackingCode') ?? '';
  const [loading, setLoading] = useState(false);
  const [loadingMetrics, setLoadingMetrics] = useState(false);

  const [response, setResponse] = useState<TrackingListResponse>();
  const [statistics, setStatistics] = useState<IStatistic[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [searchDraft, setSearchDraft] = useState(q);
  const [fromDraft, setFromDraft] = useState(formatJalaliQueryDate(from));
  const [toDraft, setToDraft] = useState(formatJalaliQueryDate(to));
  const [serviceDraft, setServiceDraft] = useState(serviceId);
  const [orderStatusDraft, setOrderStatusDraft] = useState(orderStatus);
  const [progressStateDraft, setProgressStateDraft] = useState(progressState);
  const [shippingServiceDraft, setShippingServiceDraft] = useState(shippingServiceName);
  const [locationDraft, setLocationDraft] = useState(location);
  const [trackingCodeDraft, setTrackingCodeDraft] = useState(hasTrackingCode);
  const [actionLoading, setActionLoading] = useState(false);
  const trackingAbortRef = useRef<AbortController | null>(null);
  const metricsAbortRef = useRef<AbortController | null>(null);

  const statAll = statistics.reduce((t, c) => t + c.count, 0);

  const [page, setPage] = useState(1);

  function handleLoadMetrics() {
    metricsAbortRef.current?.abort();
    const controller = new AbortController();
    metricsAbortRef.current = controller;
    setLoadingMetrics(true);

    axiosRequest(`/api/admin/tracking/statistics`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await response.text());
        return response.json() as Promise<{ overall: IStatistic[] }>;
      })
      .then((res) => {
        setStatistics(res.overall.map((x) => ({ ...x, amount: x.amount / amounts[x._id] })));
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        toast.error('خطا در بارگیری آمار فروش');
      })
      .finally(() => {
        if (metricsAbortRef.current === controller) setLoadingMetrics(false);
      });
  }

  function handleLoadTracking(enrich = false) {
    trackingAbortRef.current?.abort();
    const controller = new AbortController();
    trackingAbortRef.current = controller;
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (serviceId) params.set('serviceId', serviceId);
    if (orderStatus) params.set('orderStatus', orderStatus);
    if (progressState) params.set('progressState', progressState);
    if (shippingServiceName) params.set('shippingServiceName', shippingServiceName);
    if (location) params.set('location', location);
    if (hasTrackingCode) params.set('hasTrackingCode', hasTrackingCode);
    if (enrich) params.set('enrich', '1');
    params.set('page', `${page}`);
    params.set('limit', '50');

    axiosRequest(`/api/admin/tracking?${params.toString()}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await response.text());
        return response.json() as Promise<TrackingListResponse>;
      })
      .then((res) => {
        setResponse(res);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        toast.error('خطا در بارگیری سفارش‌ها');
      })
      .finally(() => {
        if (trackingAbortRef.current === controller) setLoading(false);
      });
  }

  function handleLiveRefresh() {
    handleLoadTracking(true);
  }

  function handleApplyFilters() {
    const fromIso = parseJalaliDateToIso(fromDraft);
    const toIso = parseJalaliDateToIso(toDraft);
    if (fromIso === null || toIso === null) {
      toast.error('تاریخ را به شمسی و با فرمت ۱۴۰۳/۰۱/۱۵ وارد کنید.');
      return;
    }
    const params = new URLSearchParams();
    if (searchDraft.trim()) params.set('q', searchDraft.trim());
    if (fromIso) params.set('from', fromIso);
    if (toIso) params.set('to', toIso);
    if (serviceDraft) params.set('serviceId', serviceDraft);
    if (orderStatusDraft) params.set('orderStatus', orderStatusDraft);
    if (progressStateDraft) params.set('progressState', progressStateDraft);
    if (shippingServiceDraft.trim()) params.set('shippingServiceName', shippingServiceDraft.trim());
    if (locationDraft.trim()) params.set('location', locationDraft.trim());
    if (trackingCodeDraft) params.set('hasTrackingCode', trackingCodeDraft);
    router.push(`/admin/tracking?${params.toString()}`);
    setPage(1);
  }

  function handleClearFilters() {
    setSearchDraft('');
    setFromDraft('');
    setToDraft('');
    setServiceDraft('');
    setOrderStatusDraft('');
    setProgressStateDraft('');
    setShippingServiceDraft('');
    setLocationDraft('');
    setTrackingCodeDraft('');
    setPage(1);
    router.push('/admin/tracking');
  }

  function formatShippingText(item: TrackingListResponse['items'][number]) {
    return buildShippingCopyText({
      customerName: item.customerName,
      customerPhone: item.customerPhone,
      postalCode: item.customerPostalCode,
      state: item.customerState,
      city: item.customerCity,
      address: item.customerAddress,
      houseNumber: item.customerHouseNumber,
      houseUnit: item.customerHouseUnit,
      items: item.items,
    });
  }

  function handleToggleSelected(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function handleCopySelected() {
    const rows = response?.items.filter((item) => selected.includes(item._id)) || [];
    const text = rows.map(formatShippingText).join('\n');
    if (!text) return toast.error('هیچ سفارشی انتخاب نشده است.');

    navigator.clipboard
      .writeText(text)
      .then(() => toast.success('متن سفارش‌ها کپی شد.'))
      .catch(() => toast.error('کپی کردن متن سفارش‌ها انجام نشد.'));
  }

  function handleCopyOne(item: TrackingListResponse['items'][number]) {
    navigator.clipboard
      .writeText(formatShippingText(item))
      .then(() => toast.success('متن سفارش کپی شد.'))
      .catch(() => toast.error('کپی کردن متن سفارش انجام نشد.'));
  }

  function handleBasalaamAction(
    item: TrackingListResponse['items'][number],
    action: 'basalaam-accept' | 'basalaam-send',
    trackingCode?: string,
    shippingServiceId?: string,
  ) {
    setActionLoading(true);
    PATCH('/api/admin/tracking', {
      id: item._id,
      action,
      trackingCode,
      shippingServiceId,
    })
      .then(() => {
        toast.success('درخواست با موفقیت ثبت شد.');
        handleLoadTracking(true);
      })
      .catch(() => toast.error('ثبت درخواست با خطا مواجه شد.'))
      .finally(() => setActionLoading(false));
  }

  function handleWebsiteAction(
    item: TrackingListResponse['items'][number],
    payload: Record<string, string>,
  ) {
    setActionLoading(true);
    PATCH('/api/admin/tracking', {
      id: item._id,
      action: 'website-update',
      ...payload,
    })
      .then(() => {
        toast.success('سفارش وب‌سایت به‌روزرسانی شد.');
        handleLoadTracking(true);
      })
      .catch(() => toast.error('به‌روزرسانی سفارش وب‌سایت انجام نشد.'))
      .finally(() => setActionLoading(false));
  }

  useEffect(() => {
    handleLoadTracking();
  }, [
    page,
    q,
    from,
    to,
    serviceId,
    orderStatus,
    progressState,
    shippingServiceName,
    location,
    hasTrackingCode,
  ]);
  useEffect(() => {
    handleLoadMetrics();
    return () => metricsAbortRef.current?.abort();
  }, []);
  useEffect(() => () => trackingAbortRef.current?.abort(), []);
  useEffect(() => {
    setSearchDraft(q);
    setFromDraft(formatJalaliQueryDate(from));
    setToDraft(formatJalaliQueryDate(to));
    setServiceDraft(serviceId);
    setOrderStatusDraft(orderStatus);
    setProgressStateDraft(progressState);
    setShippingServiceDraft(shippingServiceName);
    setLocationDraft(location);
    setTrackingCodeDraft(hasTrackingCode);
  }, [
    q,
    from,
    to,
    serviceId,
    orderStatus,
    progressState,
    shippingServiceName,
    location,
    hasTrackingCode,
  ]);

  return {
    router,
    searchParams,
    q,
    from,
    to,
    serviceId,
    orderStatus,
    progressState,
    shippingServiceName,
    location,
    hasTrackingCode,
    loading,
    setLoading,
    loadingMetrics,
    setLoadingMetrics,
    response,
    setResponse,
    statistics,
    setStatistics,
    selected,
    setSelected,
    searchDraft,
    setSearchDraft,
    fromDraft,
    setFromDraft,
    toDraft,
    setToDraft,
    serviceDraft,
    setServiceDraft,
    orderStatusDraft,
    setOrderStatusDraft,
    progressStateDraft,
    setProgressStateDraft,
    shippingServiceDraft,
    setShippingServiceDraft,
    locationDraft,
    setLocationDraft,
    trackingCodeDraft,
    setTrackingCodeDraft,
    actionLoading,
    setActionLoading,
    trackingAbortRef,
    metricsAbortRef,
    statAll,
    page,
    setPage,
    handleLoadMetrics,
    handleLoadTracking,
    handleLiveRefresh,
    handleApplyFilters,
    handleClearFilters,
    formatShippingText,
    handleToggleSelected,
    handleCopySelected,
    handleCopyOne,
    handleBasalaamAction,
    handleWebsiteAction,
  };
}
