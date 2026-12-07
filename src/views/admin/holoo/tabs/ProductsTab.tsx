'use client';
import { useProductsTabController } from './ProductsTab.products-tab-controller';
import { renderProductsTab } from './ProductsTab.products-tab-view';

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

export type ProductForm = {
  name: string;
  code: string;
  sidegrouperpcode: string;
  uniterpcode: string;
  buyprice: string;
  sellprice: string;
};

export const EMPTY_FORM: ProductForm = {
  name: '',
  code: '',
  sidegrouperpcode: '',
  uniterpcode: '',
  buyprice: '',
  sellprice: '',
};

export function ProductsTab() {
  const model = useProductsTabController();
  return renderProductsTab(model);
}

export function ProductFormCard({
  form,
  setForm,
  editErp,
  saving,
  sideGroups,
  units,
  onSave,
}: {
  form: ProductForm;
  setForm: (f: ProductForm) => void;
  editErp: string;
  saving: boolean;
  sideGroups: HGroup[];
  units: HGroup[];
  onSave: () => void;
}) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1.5}>
          {editErp && (
            <Typography variant="caption" color="primary.main">
              ویرایش کالا (ErpCode: {editErp})
            </Typography>
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              size="small"
              fullWidth
              label="نام کالا *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <TextField
              size="small"
              fullWidth
              label="کد (اختیاری)"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              size="small"
              fullWidth
              select
              SelectProps={{ native: true }}
              label={editErp ? 'گروه فرعی (بدون تغییر)' : 'گروه فرعی *'}
              value={form.sidegrouperpcode}
              onChange={(e) => setForm({ ...form, sidegrouperpcode: e.target.value })}
              disabled={Boolean(editErp)}
            >
              <option value="">انتخاب گروه...</option>
              {sideGroups.map((g) => (
                <option key={g.ErpCode} value={g.ErpCode}>
                  {g.Name}
                </option>
              ))}
            </TextField>
            <TextField
              size="small"
              fullWidth
              select
              SelectProps={{ native: true }}
              label="واحد"
              value={form.uniterpcode}
              onChange={(e) => setForm({ ...form, uniterpcode: e.target.value })}
            >
              <option value="">انتخاب واحد...</option>
              {units.map((u) => (
                <option key={u.ErpCode} value={u.ErpCode}>
                  {u.Name}
                </option>
              ))}
            </TextField>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              size="small"
              fullWidth
              label="قیمت خرید (ریال)"
              type="number"
              value={form.buyprice}
              onChange={(e) => setForm({ ...form, buyprice: e.target.value })}
            />
            <TextField
              size="small"
              fullWidth
              label="قیمت فروش (ریال)"
              type="number"
              value={form.sellprice}
              onChange={(e) => setForm({ ...form, sellprice: e.target.value })}
            />
          </Stack>
          <Stack direction="row" justifyContent="flex-end">
            <Button
              variant="contained"
              onClick={onSave}
              disabled={saving}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {editErp ? 'ذخیره ویرایش' : 'ثبت در هلو'}
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
