'use client';

import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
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
import { toast } from 'sonner';
import type { HolooCustomer } from '../types';
import { api } from '../utils';
import { SearchBar } from '../components';

type Panel = { channel: string; vendorId: string; key: string; count: number };
type CustOption = { Name: string; ErpCode: string };

type CustomerForm = {
  name: string;
  mobile: string;
  code: string;
  custtype: string;
  ispurchaser: boolean;
  isseller: boolean;
  Credit: string;
  nationalid: string;
  address: string;
};

const EMPTY_FORM: CustomerForm = {
  name: '',
  mobile: '',
  code: '',
  custtype: '0',
  ispurchaser: true,
  isseller: false,
  Credit: '',
  nationalid: '',
  address: '',
};

const CHANNEL_FA: Record<string, string> = {
  site: 'سایت',
  digikala: 'دیجی‌کالا',
  basalaam: 'باسلام',
  snapp: 'اسنپ‌شاپ',
};

export function CustomersTab() {
  const [code, setCode] = useState('');
  const [rows, setRows] = useState<HolooCustomer[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CustomerForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [editErp, setEditErp] = useState<string>('');

  // Marketplace panel → Holoo customer mapping
  const [panels, setPanels] = useState<Panel[]>([]);
  const [custOptions, setCustOptions] = useState<CustOption[]>([]);
  const [vendorMap, setVendorMap] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);
    try {
      const q = code.trim() ? `?code=${encodeURIComponent(code.trim())}` : '';
      const res = await api<{ customers: HolooCustomer[] }>(`/api/holoo/customers${q}`);
      setRows(res.customers || []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadVendorMap() {
    try {
      const res = await api<{
        panels: Panel[];
        customers: CustOption[];
        map: Record<string, string>;
      }>('/api/holoo/vendor-map');
      setPanels(res.panels || []);
      setCustOptions(res.customers || []);
      setVendorMap(res.map || {});
    } catch {
      /* ignore */
    }
  }

  async function saveVendor(key: string, erp: string) {
    setVendorMap((m) => {
      const next = { ...m };
      if (erp) next[key] = erp;
      else delete next[key];
      return next;
    });
    try {
      await api('/api/holoo/vendor-map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, erpcode: erp }),
      });
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  useEffect(() => {
    load();
    loadVendorMap();
  }, []);

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditErp('');
  }

  function startEdit(c: HolooCustomer) {
    setForm({
      ...EMPTY_FORM,
      name: c.Name || '',
      mobile: c.Mobile || '',
      code: c.Code || '',
    });
    setEditErp(c.ErpCode);
    setShowForm(true);
  }

  async function save() {
    if (!form.name.trim()) {
      toast.error('نام طرف‌حساب الزامی است');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        mobile: form.mobile.trim() || undefined,
        code: form.code.trim() || undefined,
        custtype: Number(form.custtype) === 1 ? 1 : 0,
        ispurchaser: form.ispurchaser,
        isseller: form.isseller,
        Credit: form.Credit ? Number(form.Credit) : undefined,
        nationalid: form.nationalid.trim() || undefined,
        address: form.address.trim() || undefined,
      };
      const res = await api<{ success: boolean; ErpCode?: string }>('/api/holoo/customers', {
        method: editErp ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editErp ? { ...payload, erpcode: editErp } : payload),
      });
      toast.success(editErp ? 'طرف‌حساب ویرایش شد' : `طرف‌حساب ثبت شد (ErpCode: ${res.ErpCode})`);
      resetForm();
      setShowForm(false);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack spacing={2}>
      <VendorMapCard
        panels={panels}
        custOptions={custOptions}
        vendorMap={vendorMap}
        onSaveVendor={saveVendor}
      />

      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
        <Box flex={1}>
          <SearchBar
            value={code}
            onChange={setCode}
            onSearch={load}
            loading={loading}
            placeholder="کد طرف‌حساب (اختیاری)"
          />
        </Box>
        <Button
          variant={showForm ? 'outlined' : 'contained'}
          onClick={() => {
            if (showForm) resetForm();
            setShowForm((s) => !s);
          }}
        >
          {showForm ? 'بستن فرم' : 'افزودن طرف‌حساب'}
        </Button>
      </Stack>

      {showForm && (
        <CustomerFormCard
          form={form}
          setForm={setForm}
          editErp={editErp}
          saving={saving}
          onSave={save}
        />
      )}

      <Divider />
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
                <TableCell>موبایل</TableCell>
                <TableCell>مانده</TableCell>
                <TableCell>ErpCode</TableCell>
                <TableCell align="center">ویرایش</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.ErpCode} hover>
                  <TableCell>{c.Code}</TableCell>
                  <TableCell>{c.Name}</TableCell>
                  <TableCell>{c.Mobile || '—'}</TableCell>
                  <TableCell>{c.Mandeh || '—'}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{c.ErpCode}</TableCell>
                  <TableCell align="center">
                    <Button size="small" onClick={() => startEdit(c)}>
                      ویرایش
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Stack>
  );
}

function VendorMapCard({
  panels,
  custOptions,
  vendorMap,
  onSaveVendor,
}: {
  panels: Panel[];
  custOptions: CustOption[];
  vendorMap: Record<string, string>;
  onSaveVendor: (key: string, erp: string) => void;
}) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography fontWeight={700} mb={0.5}>
          اتصالِ پنلِ مارکت‌پلیس به طرف‌حساب
        </Typography>
        <Typography variant="body2" color="text.secondary" mb={1.5}>
          هر پنلِ فروشنده (مثلِ دیجی‌کالا «پادیرا») را به یک طرف‌حسابِ هلو وصل کنید تا فاکتورهای آن
          پنل به همان طرف‌حساب بروند. اگر وصل نشود، طرف‌حساب به‌صورتِ خودکار بر اساسِ نامِ پنل ساخته
          می‌شود.
        </Typography>
        {panels.length > 0 ? (
          <TableContainer sx={{ maxHeight: 320 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow sx={{ '& th': { fontWeight: 700 } }}>
                  <TableCell>کانال</TableCell>
                  <TableCell>پنل (vendor)</TableCell>
                  <TableCell align="center">سفارش‌ها</TableCell>
                  <TableCell>طرف‌حسابِ هلو</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {panels.map((p) => (
                  <TableRow key={p.key} hover>
                    <TableCell>{CHANNEL_FA[p.channel] || p.channel}</TableCell>
                    <TableCell>{p.vendorId || '—'}</TableCell>
                    <TableCell align="center">{p.count.toLocaleString('fa-IR')}</TableCell>
                    <TableCell>
                      <TextField
                        size="small"
                        select
                        SelectProps={{ native: true }}
                        value={vendorMap[p.key] || ''}
                        onChange={(e) => onSaveVendor(p.key, e.target.value)}
                        sx={{ minWidth: 280 }}
                      >
                        <option value="">— خودکار (بر اساس نام) —</option>
                        {custOptions.map((c) => (
                          <option key={c.ErpCode} value={c.ErpCode}>
                            {c.Name}
                          </option>
                        ))}
                      </TextField>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Typography variant="caption" color="text.secondary">
            هنوز سفارشی از پنل‌های مارکت‌پلیس ثبت نشده.
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

function CustomerFormCard({
  form,
  setForm,
  editErp,
  saving,
  onSave,
}: {
  form: CustomerForm;
  setForm: (f: CustomerForm) => void;
  editErp: string;
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1.5}>
          {editErp && (
            <Typography variant="caption" color="primary.main">
              ویرایش طرف‌حساب (ErpCode: {editErp})
            </Typography>
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              size="small"
              fullWidth
              label="نام *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <TextField
              size="small"
              fullWidth
              label="موبایل"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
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
              label="نوع"
              value={form.custtype}
              onChange={(e) => setForm({ ...form, custtype: e.target.value })}
            >
              <option value="0">بدهکار</option>
              <option value="1">بستانکار</option>
            </TextField>
            <TextField
              size="small"
              fullWidth
              label="حد اعتبار (ریال)"
              type="number"
              value={form.Credit}
              onChange={(e) => setForm({ ...form, Credit: e.target.value })}
            />
            <TextField
              size="small"
              fullWidth
              label="کد ملی"
              value={form.nationalid}
              onChange={(e) => setForm({ ...form, nationalid: e.target.value })}
            />
          </Stack>
          <TextField
            size="small"
            fullWidth
            label="آدرس"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <Stack direction="row" spacing={2} alignItems="center">
            <Chip
              label="خریدار"
              color={form.ispurchaser ? 'primary' : 'default'}
              variant={form.ispurchaser ? 'filled' : 'outlined'}
              onClick={() => setForm({ ...form, ispurchaser: !form.ispurchaser })}
              size="small"
            />
            <Chip
              label="فروشنده"
              color={form.isseller ? 'primary' : 'default'}
              variant={form.isseller ? 'filled' : 'outlined'}
              onClick={() => setForm({ ...form, isseller: !form.isseller })}
              size="small"
            />
            <Box flex={1} />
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
