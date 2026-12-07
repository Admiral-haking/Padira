'use client';

import { axiosRequest } from '@/utils/axios-request';
import { RefreshButton } from '@/components/refresh';
import { PageJumper } from '@/components/search/pagination';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  Pagination,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import QuestionAnswerRoundedIcon from '@mui/icons-material/QuestionAnswerRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import PendingRoundedIcon from '@mui/icons-material/PendingRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { QuestionItem, QuestionsData } from './questions-spec-types';
import { formatDate, getAnswerState, ANSWER_STATUS } from './questions-spec-helpers';
import { QuestionCard, FilterKey, FILTER_OPTIONS } from './questions-spec';

export function useQuestionsSpecController({ vendorId }: { vendorId: string }) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<QuestionsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<FilterKey>('unanswered');
  const [localAnswered, setLocalAnswered] = useState<Set<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkDone, setBulkDone] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const [template, setTemplate] = useState('');
  useEffect(() => {
    axiosRequest(`/api/digikala/open-api/preferences?vendorId=${encodeURIComponent(vendorId)}`, {
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        const prefs = payload?.data ?? {};
        if (prefs.questionAnswerTemplate) setTemplate(prefs.questionAnswerTemplate);
      })
      .catch(() => null);
  }, [vendorId]);

  function load() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    // Filter answer status server-side so unanswered questions on other pages
    // are not hidden. Text search stays client-side (no documented text param).
    const params = new URLSearchParams({ vendorId, page: String(page), size: '50' });
    if (filter !== 'all') params.set('search[answer-status]', filter);

    axiosRequest(`/api/digikala/open-api/questions?${params.toString()}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (r) => {
        const json = await r.json().catch(() => null);
        if (!r.ok) {
          const msg = json?.error || json?.data?.message || `خطای ${r.status}`;
          throw new Error(msg);
        }
        // proxy: {status, data: DGK_response} where DGK_response = {status, data: {items, pager}}
        const data = json?.data?.data ?? {};
        setResponse({ items: data?.items ?? [], pager: data?.pager });
        setLocalAnswered(new Set());
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری سوالات');
        toast.error('خطا در بارگیری سوالات دیجی‌کالا');
      })
      .finally(() => {
        if (abortRef.current === controller) setLoading(false);
      });
  }

  useEffect(load, [page, vendorId, filter]);
  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  // Client-side filter + search
  const items = useMemo(() => {
    const all: QuestionItem[] = (response?.items ?? []).map((q) => ({
      ...q,
      // mark locally answered questions as pending
      answer: localAnswered.has(q.id)
        ? {
            id: 0,
            body: '',
            files: [],
            status: { title: 'در حال بررسی', key: 'pending' },
            date: '',
          }
        : q.answer,
      answer_count: localAnswered.has(q.id) ? 1 : q.answer_count,
    }));

    const term = deferredQuery.trim().toLowerCase();

    return all.filter((q) => {
      // Text search
      if (term) {
        const haystack = [q.body, q.user, q.product?.title, String(q.id)].join(' ').toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      // Status filter
      if (filter === 'all') return true;
      const state = getAnswerState(q);
      if (filter === 'unanswered') return state === null;
      if (filter === 'pending') return state === 'pending';
      if (filter === 'confirmed') return state === 'confirmed';
      if (filter === 'rejected') return state === 'rejected';
      return true;
    });
  }, [deferredQuery, response?.items, localAnswered, filter]);

  // Count badges for filter chips
  const counts = useMemo(() => {
    const all = response?.items ?? [];
    return {
      all: all.length,
      unanswered: all.filter((q) => getAnswerState(q) === null).length,
      pending: all.filter((q) => getAnswerState(q) === 'pending').length,
      confirmed: all.filter((q) => getAnswerState(q) === 'confirmed').length,
      rejected: all.filter((q) => getAnswerState(q) === 'rejected').length,
    };
  }, [response?.items]);

  const totalPages = Math.max(1, Number(response?.pager?.total_pages ?? 1));
  const totalRows = Number(response?.pager?.total_rows ?? response?.items?.length ?? 0);
  const isInitialLoading = loading && !response;

  function handleFilterChange(f: FilterKey) {
    setFilter(f);
    setPage(1);
  }

  // Questions in the current view that still need an answer (unanswered or rejected).
  const answerable = useMemo(
    () =>
      items.filter((q) => {
        const s = getAnswerState(q);
        return s === null || s === 'rejected';
      }),
    [items],
  );

  // Send the prepared template as the answer to every answerable question here.
  async function handleBulkAnswer() {
    const text = template.trim();
    if (!text) {
      toast.error('ابتدا متن آمادهٔ پاسخ را در تنظیمات دیجی‌کالا ثبت کنید');
      return;
    }
    if (!answerable.length) return;
    if (!confirm(`ارسال پاسخ آماده به ${answerable.length} سوال بی‌پاسخ؟`)) return;
    setBulkBusy(true);
    setBulkDone(0);
    let ok = 0;
    let fail = 0;
    for (const q of answerable) {
      try {
        const r = await axiosRequest(
          `/api/digikala/open-api/questions/answer?vendorId=${encodeURIComponent(vendorId)}`,
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ question_id: q.id, answer: text }),
          },
        );
        if (!r.ok) throw new Error();
        setLocalAnswered((prev) => new Set([...prev, q.id]));
        ok += 1;
      } catch {
        fail += 1;
      }
      setBulkDone((d) => d + 1);
    }
    setBulkBusy(false);
    if (fail)
      toast.warning(
        `${ok.toLocaleString('fa-IR')} پاسخ ارسال شد، ${fail.toLocaleString('fa-IR')} ناموفق`,
      );
    else toast.success(`${ok.toLocaleString('fa-IR')} پاسخ ارسال شد`);
  }

  return {
    vendorId,
    loading,
    setLoading,
    response,
    setResponse,
    error,
    setError,
    query,
    setQuery,
    deferredQuery,
    page,
    setPage,
    filter,
    setFilter,
    localAnswered,
    setLocalAnswered,
    bulkBusy,
    setBulkBusy,
    bulkDone,
    setBulkDone,
    abortRef,
    template,
    setTemplate,
    load,
    items,
    counts,
    totalPages,
    totalRows,
    isInitialLoading,
    handleFilterChange,
    answerable,
    handleBulkAnswer,
  };
}
