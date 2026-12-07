'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useState, type MouseEvent } from 'react';
import { toast } from 'sonner';

import { faNumber } from '@/components/admin/admin-tokens';
import { useAdminColumnVisibility } from '@/components/admin/use-admin-column-visibility';
import { buildShippingCopyText, copyShippingText } from '@/orders/utils/shippingText';

import type { OrdersTableInvoice } from './orders-table-helpers';
import type { OrdersTableProps } from './OrdersTable';

export function useOrdersTableController({ invoices, page, pages, onRefresh }: OrdersTableProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [columnVisibility, setColumnVisibility] = useAdminColumnVisibility();
  const [holooBusy, setHolooBusy] = useState(false);

  useEffect(() => {
    setSelectedIds((current) => {
      const visibleIds = new Set(invoices.map((invoice) => invoice.id));
      const next = new Set([...current].filter((id) => visibleIds.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [invoices]);

  const handleCopy = (invoice: OrdersTableInvoice, event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    copyShippingText({
      customerName: invoice.customerName,
      customerPhone: invoice.customerPhone,
      postalCode: invoice.customerPostalCode,
      state: invoice.customerState,
      city: invoice.customerCity,
      address: invoice.customerAddress,
      items: invoice.lines,
    })
      .then(() => toast.success('متن ارسال سفارش کپی شد.'))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  };

  const toggleAllVisible = (checked: boolean) => {
    setSelectedIds(checked ? new Set(invoices.map((invoice) => invoice.id)) : new Set());
  };

  const toggleInvoice = (invoiceId: string, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(invoiceId);
      } else {
        next.delete(invoiceId);
      }
      return next;
    });
  };

  const handleCopySelected = () => {
    const selectedInvoices = invoices.filter((invoice) => selectedIds.has(invoice.id));
    if (selectedInvoices.length === 0) {
      toast.error('هیچ سفارشی انتخاب نشده است.');
      return;
    }

    const text = selectedInvoices
      .map((invoice) =>
        buildShippingCopyText({
          customerName: invoice.customerName,
          customerPhone: invoice.customerPhone,
          postalCode: invoice.customerPostalCode,
          state: invoice.customerState,
          city: invoice.customerCity,
          address: invoice.customerAddress,
          items: invoice.lines,
        }),
      )
      .filter(Boolean)
      .join('\n');

    navigator.clipboard
      .writeText(text)
      .then(() => toast.success('متن ارسال سفارش های انتخاب شده کپی شد.'))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  };

  const handleSendSelectedToHoloo = () => {
    const ids = invoices.filter((i) => selectedIds.has(i.id)).map((i) => i.id);
    if (ids.length === 0) {
      toast.error('هیچ سفارشی انتخاب نشده است.');
      return;
    }
    if (!window.confirm(`ارسال ${faNumber(ids.length)} فاکتور انتخاب‌شده به هلو؟`)) return;
    setHolooBusy(true);
    const tId = toast.loading(`در حال ارسال ${faNumber(ids.length)} فاکتور به هلو...`);
    axiosRequest('/api/holoo/sync-invoice/bulk', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoiceIds: ids }),
    })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j?.error || `خطای ${r.status}`);
        return j as { processed?: number; succeeded?: number };
      })
      .then((j) => {
        const ok = j.succeeded ?? 0;
        const fail = (j.processed ?? ids.length) - ok;
        if (fail > 0)
          toast.warning(`${faNumber(ok)} فاکتور در هلو ثبت شد، ${faNumber(fail)} ناموفق/رد شد`);
        else toast.success(`${faNumber(ok)} فاکتور در هلو ثبت شد`);
        setSelectedIds(new Set());
        onRefresh?.();
      })
      .catch((e) => toast.error(e instanceof Error ? e.message : 'خطا در ارسال به هلو'))
      .finally(() => {
        setHolooBusy(false);
        toast.dismiss(tId);
      });
  };

  const selectedVisibleCount = invoices.filter((invoice) => selectedIds.has(invoice.id)).length;
  const allVisibleSelected = invoices.length > 0 && selectedVisibleCount === invoices.length;
  const someVisibleSelected = selectedVisibleCount > 0 && selectedVisibleCount < invoices.length;

  return {
    invoices,
    page,
    pages,
    onRefresh,
    selectedIds,
    columnVisibility,
    setColumnVisibility,
    setSelectedIds,
    holooBusy,
    setHolooBusy,
    handleCopy,
    toggleAllVisible,
    toggleInvoice,
    handleCopySelected,
    handleSendSelectedToHoloo,
    selectedVisibleCount,
    allVisibleSelected,
    someVisibleSelected,
  };
}
