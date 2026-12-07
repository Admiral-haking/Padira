'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'sonner';
import type { HolooProduct, HGroup } from '../types';
import { api } from '../utils';
import { SearchBar } from '../components';
import { ProductForm, EMPTY_FORM, ProductFormCard } from './ProductsTab';

export function useProductsTabController() {
  const [code, setCode] = useState('');
  const [rows, setRows] = useState<HolooProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [sideGroups, setSideGroups] = useState<HGroup[]>([]);
  const [units, setUnits] = useState<HGroup[]>([]);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [editErp, setEditErp] = useState<string>('');
  const [page, setPage] = useState(0); // 0-based for MUI TablePagination
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);

  const load = useCallback(
    async (opts?: { page?: number; limit?: number }) => {
      const p = opts?.page ?? page;
      const l = opts?.limit ?? limit;
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (code.trim()) params.set('code', code.trim());
        params.set('page', String(p + 1)); // server is 1-based
        params.set('limit', String(l));
        const res = await api<{ products: HolooProduct[]; total?: number }>(
          `/api/holoo/products?${params.toString()}`,
        );
        setRows(res.products || []);
        setTotal(res.total ?? (res.products?.length || 0));
      } catch (e: any) {
        toast.error(e.message);
      } finally {
        setLoading(false);
      }
    },
    [code, page, limit],
  );

  // Reset to first page on a new search; reload when page/limit change.
  function search() {
    setPage(0);
    load({ page: 0 });
  }

  useEffect(() => {
    load();
  }, [page, limit]);

  async function ensureGroups() {
    if (!sideGroups.length) {
      try {
        const res = await api<{ sideGroups: HGroup[]; units: HGroup[] }>('/api/holoo/groups');
        setSideGroups(res.sideGroups || []);
        setUnits(res.units || []);
      } catch (e: any) {
        toast.error(e.message);
      }
    }
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditErp('');
  }

  function openForm() {
    if (showForm) {
      resetForm();
      setShowForm(false);
      return;
    }
    setShowForm(true);
    ensureGroups();
  }

  function startEdit(p: HolooProduct) {
    ensureGroups();
    setForm({
      ...EMPTY_FORM,
      name: p.Name || '',
      code: p.Code || '',
      sellprice: String(p.SellPrice ?? ''),
    });
    setEditErp(p.ErpCode);
    setShowForm(true);
  }

  async function save() {
    if (!form.name.trim()) {
      toast.error('نام کالا الزامی است');
      return;
    }
    if (!editErp && !form.sidegrouperpcode) {
      toast.error('گروه فرعی را انتخاب کنید');
      return;
    }
    setSaving(true);
    try {
      const base: Record<string, unknown> = {
        name: form.name.trim(),
        code: form.code.trim() || undefined,
        uniterpcode: form.uniterpcode || undefined,
        buyprice: form.buyprice ? Number(form.buyprice) : undefined,
        sellprice: form.sellprice ? Number(form.sellprice) : undefined,
      };
      const res = await api<{ success: boolean; ErpCode?: string }>('/api/holoo/products', {
        method: editErp ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editErp
            ? { ...base, erpcode: editErp }
            : { ...base, sidegrouperpcode: form.sidegrouperpcode },
        ),
      });
      toast.success(editErp ? 'کالا ویرایش شد' : `کالا ثبت شد (ErpCode: ${res.ErpCode})`);
      resetForm();
      setShowForm(false);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  return {
    code,
    setCode,
    rows,
    setRows,
    loading,
    setLoading,
    showForm,
    setShowForm,
    sideGroups,
    setSideGroups,
    units,
    setUnits,
    form,
    setForm,
    saving,
    setSaving,
    editErp,
    setEditErp,
    page,
    setPage,
    limit,
    setLimit,
    total,
    setTotal,
    load,
    search,
    ensureGroups,
    resetForm,
    openForm,
    startEdit,
    save,
  };
}
