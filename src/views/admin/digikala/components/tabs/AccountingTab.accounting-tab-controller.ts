'use client';
import { useEffect, useRef, useState } from 'react';
import { callProxy, pickFinancialAmount, type InvoiceRow } from '../insight-helpers';

export type FinanceAmount = { amount?: number; count?: number } | undefined;

export interface FinanceSummary {
  total?: FinanceAmount;
  pending?: FinanceAmount;
  accepted?: FinanceAmount;
  released?: FinanceAmount;
  paid?: FinanceAmount;
  next_settlement_date?: string;
  payout_cycle?: { days?: number; title?: string };
}

export interface PayoutRow {
  id?: number;
  amount?: number;
  status?: string;
  tracking_code?: string;
  suggested_payout_at?: string;
  payout_date?: string;
}

export interface FinanceOverview {
  sales?: { title?: string; total_amount?: number };
  sales_returns?: { title?: string; total_amount?: number };
}

function daysAgo(days: number) {
  const d = new Date(Date.now() - days * 24 * 3600_000);
  return d.toISOString().slice(0, 10);
}

export function useAccountingTabController({ vendorId }: { vendorId: string }) {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [overview, setOverview] = useState<FinanceOverview | null>(null);
  const [sourceErrors, setSourceErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRow | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    const start = daysAgo(30);
    const end = daysAgo(0);

    // Every documented finance endpoint is queried; a failure in one card must
    // not hide the others, so each error is reported per source instead of
    // silently dropping the call.
    Promise.allSettled([
      callProxy(vendorId, 'invoices?page=1&size=50', ctrl.signal),
      callProxy(vendorId, 'finance/transactions/summary', ctrl.signal),
      callProxy(vendorId, 'finance/payouts?page=1&size=50', ctrl.signal),
      callProxy(vendorId, `finance/overview/v2?start_date=${start}&end_date=${end}`, ctrl.signal),
      callProxy(vendorId, 'shipping-services/wallet/balance', ctrl.signal),
    ])
      .then(([inv, sum, pay, ov, bal]) => {
        const pick = (v: any) => v?.data?.data ?? v?.data ?? {};
        const failures: Record<string, string> = {};
        const reason = (r: PromiseSettledResult<any>) =>
          r.status === 'rejected' && r.reason?.name !== 'AbortError'
            ? String(r.reason?.message ?? 'ناموفق')
            : null;

        if (inv.status === 'fulfilled') {
          const d = pick(inv.value);
          setInvoices((d?.items ?? (Array.isArray(d) ? d : [])) as InvoiceRow[]);
        } else {
          const m = reason(inv);
          if (m) failures['صورتحساب‌ها'] = m;
        }

        if (sum.status === 'fulfilled') {
          setSummary(pick(sum.value) as FinanceSummary);
        } else {
          const m = reason(sum);
          if (m) failures['خلاصه مالی'] = m;
        }

        if (pay.status === 'fulfilled') {
          const d = pick(pay.value);
          setPayouts((d?.items ?? (Array.isArray(d) ? d : [])) as PayoutRow[]);
        } else {
          const m = reason(pay);
          if (m) failures['تسویه‌ها'] = m;
        }

        if (ov.status === 'fulfilled') {
          setOverview(pick(ov.value) as FinanceOverview);
        } else {
          const m = reason(ov);
          if (m) failures['گزارش دوره'] = m;
        }

        if (bal.status === 'fulfilled') {
          const d = pick(bal.value);
          const direct = d?.balance ?? d?.amount ?? d?.wallet_balance ?? d?.credit;
          const b = typeof direct === 'number' ? direct : pickFinancialAmount(d);
          setWalletBalance(b ? b : null);
        } else {
          const m = reason(bal);
          if (m) failures['کیف پول مرسولات'] = m;
        }

        setSourceErrors(failures);
        if (Object.keys(failures).length === 5) {
          setError(Object.values(failures)[0] ?? 'خطا در بارگیری اطلاعات مالی');
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [vendorId]);

  const totalInvoices = invoices.reduce((s, it) => s + pickFinancialAmount(it), 0);

  return {
    vendorId,
    invoices,
    setInvoices,
    walletBalance,
    setWalletBalance,
    summary,
    setSummary,
    payouts,
    setPayouts,
    overview,
    setOverview,
    sourceErrors,
    setSourceErrors,
    loading,
    setLoading,
    error,
    setError,
    selectedInvoice,
    setSelectedInvoice,
    abortRef,
    load,
    totalInvoices,
  };
}
