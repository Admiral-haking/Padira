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

import type { useProductsTabController } from './ProductsTab.products-tab-controller';

type Model = ReturnType<typeof useProductsTabController>;

export function renderProductsTab(model: Model) {
  const {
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
  } = model;
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
        <Box flex={1}>
          <SearchBar
            value={code}
            onChange={setCode}
            onSearch={search}
            loading={loading}
            placeholder="کد کالا (اختیاری)"
          />
        </Box>
        <Button variant={showForm ? 'outlined' : 'contained'} onClick={openForm}>
          {showForm ? 'بستن فرم' : 'افزودن کالا'}
        </Button>
      </Stack>

      {showForm && (
        <ProductFormCard
          form={form}
          setForm={setForm}
          editErp={editErp}
          saving={saving}
          sideGroups={sideGroups}
          units={units}
          onSave={save}
        />
      )}

      <Divider />
      {total > 0 && (
        <Typography variant="caption" color="text.secondary">
          {total.toLocaleString('fa-IR')} کالا
        </Typography>
      )}
      {loading ? (
        <Box textAlign="center" py={4}>
          <CircularProgress size={28} />
        </Box>
      ) : !rows.length ? (
        <Typography color="text.secondary" textAlign="center" py={4}>
          موردی برای نمایش نیست.
        </Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 700 } }}>
                <TableCell>کد</TableCell>
                <TableCell>نام</TableCell>
                <TableCell>موجودی</TableCell>
                <TableCell>قیمت فروش</TableCell>
                <TableCell>ErpCode</TableCell>
                <TableCell align="center">ویرایش</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.ErpCode} hover>
                  <TableCell>{p.Code}</TableCell>
                  <TableCell>{p.Name}</TableCell>
                  <TableCell>{p.Few || '—'}</TableCell>
                  <TableCell>{p.SellPrice || '—'}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{p.ErpCode}</TableCell>
                  <TableCell align="center">
                    <Button size="small" onClick={() => startEdit(p)}>
                      ویرایش
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div"
            count={total}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={limit}
            onRowsPerPageChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(0);
            }}
            rowsPerPageOptions={[20, 50, 100]}
            labelRowsPerPage="تعداد در صفحه:"
            labelDisplayedRows={({ from, to, count }) =>
              `${from.toLocaleString('fa-IR')}–${to.toLocaleString('fa-IR')} از ${count.toLocaleString('fa-IR')}`
            }
          />
        </TableContainer>
      )}
    </Stack>
  );
}
