'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  LinearProgress,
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
import { CheckCircleRounded, ErrorRounded, RefreshRounded, SyncRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { HolooProduct, HGroup } from '../types';
import { api } from '../utils';
import { SearchBar } from '../components';

import type { useProductMappingTabController } from './ProductMappingTab.product-mapping-tab-controller';

type Model = ReturnType<typeof useProductMappingTabController>;

export function renderProductMappingTab(model: Model) {
  const {
    mappings,
    setMappings,
    loading,
    setLoading,
    autoBusy,
    setAutoBusy,
    batchBusy,
    setBatchBusy,
    batchProgress,
    setBatchProgress,
    sku,
    setSku,
    holooCode,
    setHolooCode,
    found,
    setFound,
    searching,
    setSearching,
    sideGroups,
    setSideGroups,
    prefixes,
    setPrefixes,
    prefixMap,
    setPrefixMap,
    verifyBusy,
    setVerifyBusy,
    verifyResult,
    setVerifyResult,
    verifyPrefixMap,
    load,
    savePrefix,
    batchSend,
    autoMap,
    searchHoloo,
    assign,
    remove,
  } = model;
  return (
    <Stack spacing={2}>
      <Alert severity="info" variant="outlined">
        برای ثبتِ خودکارِ فاکتورها در هلو، هر کالای فروشگاه باید به یک کالای هلو نگاشت شود. کدِ کالا
        در هلو همان <b>بارکدِ</b> کالاست. «نگاشت خودکار» بارکدِ کالا را با کدِ کالای هلو تطبیق
        می‌دهد؛ موارد بدونِ تطبیق را دستی نگاشت کنید.
      </Alert>

      <Card variant="outlined">
        <CardContent>
          <Typography fontWeight={700} mb={0.5}>
            گروه‌بندیِ حسابداری — اتصالِ پریفیکس به گروهِ فرعی
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={1.5}>
            کدِ حسابداریِ هر کالا همان <b>بارکدِ</b> آن است (مثلِ <code>۰۰۱-۲۸۴۲۱۱۵</code>). بخشِ
            پیش از خط‌تیره، <b>پریفیکسِ</b> حسابداری است. گروه‌های فرعی را خودتان در پنلِ هلو
            بسازید، سپس هر پریفیکس را به یک گروهِ فرعی وصل کنید. هنگامِ ثبتِ فاکتور، کالا با کد =
            بارکد و زیرِ همان گروهِ فرعی ثبت می‌شود. <b>پریفیکسِ وصل‌نشده → کالا سینک نمی‌شود</b>{' '}
            (کدِ ساختگی ساخته نمی‌شود).
          </Typography>

          {prefixes.length > 0 ? (
            <TableContainer sx={{ maxHeight: 360 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700 } }}>
                    <TableCell>پریفیکس</TableCell>
                    <TableCell>نمونه بارکد</TableCell>
                    <TableCell align="center">تعداد کالا</TableCell>
                    <TableCell>گروه فرعیِ هلو</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {prefixes.map((p) => (
                    <TableRow key={p.prefix} hover>
                      <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                        {p.prefix}
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{p.sample}</TableCell>
                      <TableCell align="center">{p.count.toLocaleString('fa-IR')}</TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          select
                          SelectProps={{ native: true }}
                          value={prefixMap[p.prefix] || ''}
                          onChange={(e) => savePrefix(p.prefix, e.target.value)}
                          sx={{ minWidth: 260 }}
                        >
                          <option value="">— وصل‌نشده —</option>
                          {sideGroups.map((g) => (
                            <option key={g.ErpCode} value={g.ErpCode}>
                              {g.Name}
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
              هیچ بارکدِ دارای پریفیکس (الگوی «۰۰۱-…») در کالاهای سایت یافت نشد.
            </Typography>
          )}

          <Stack direction="row" spacing={1} alignItems="center" mt={2}>
            <Button
              size="small"
              variant="outlined"
              onClick={verifyPrefixMap}
              disabled={verifyBusy}
              startIcon={verifyBusy ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              بررسی اعتبار نگاشت‌ها در هلو
            </Button>
            <Typography variant="caption" color="text.secondary">
              بررسی می‌کند آیا گروه فرعیِ هر پریفیکس هنوز در هلو موجود است (در صورت بازساخت گروه‌ها،
              نگاشت نامعتبر می‌شود).
            </Typography>
          </Stack>

          {verifyResult && (
            <Box mt={1.5}>
              <Typography
                variant="body2"
                color={verifyResult.invalidCount ? 'warning.main' : 'success.main'}
                mb={verifyResult.invalidCount ? 1 : 0}
              >
                {verifyResult.note}
              </Typography>
              {verifyResult.invalidCount > 0 && (
                <Stack direction="row" gap={0.5} flexWrap="wrap">
                  {verifyResult.results
                    .filter((r) => !r.valid)
                    .map((r) => (
                      <Chip
                        key={r.prefix}
                        size="small"
                        color="warning"
                        variant="outlined"
                        label={`${r.prefix} — نامعتبر`}
                        sx={{ fontFamily: 'monospace' }}
                      />
                    ))}
                </Stack>
              )}
            </Box>
          )}
        </CardContent>
      </Card>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        alignItems={{ sm: 'center' }}
        flexWrap="wrap"
      >
        <Button
          variant="contained"
          color="secondary"
          onClick={batchSend}
          disabled={batchBusy}
          startIcon={batchBusy ? <CircularProgress size={16} color="inherit" /> : <SyncRounded />}
        >
          ارسال گروهی کالا به هلو
        </Button>
        <Button
          variant="outlined"
          onClick={autoMap}
          disabled={autoBusy}
          startIcon={autoBusy ? <CircularProgress size={16} color="inherit" /> : <SyncRounded />}
        >
          نگاشت خودکار (۶۰ تای بعدی)
        </Button>
        <Typography variant="caption" color="text.secondary">
          {mappings.length.toLocaleString('fa-IR')} نگاشت ذخیره شده
        </Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary">
        ابتدا «ارسال گروهی کالا» کالاها را در هلو می‌سازد؛ سپس «نگاشت خودکار» SKUها را به کالای هلو
        وصل می‌کند. ارسال به‌صورت تکه‌تکه انجام می‌شود تا خطای ۵۰۴ ندهد.
      </Typography>

      {batchProgress && (
        <Box>
          <Stack direction="row" justifyContent="space-between" mb={0.5}>
            <Typography variant="caption">در حال ارسال به هلو…</Typography>
            <Typography variant="caption">
              {batchProgress.done.toLocaleString('fa-IR')} /{' '}
              {batchProgress.total.toLocaleString('fa-IR')}
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={
              batchProgress.total ? Math.round((batchProgress.done / batchProgress.total) * 100) : 0
            }
          />
        </Box>
      )}

      <Card variant="outlined">
        <CardContent>
          <Typography fontWeight={700} mb={1}>
            نگاشت دستی
          </Typography>
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                size="small"
                fullWidth
                label="SKU سایت"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
              />
              <TextField
                size="small"
                fullWidth
                label="کد کالا در هلو"
                value={holooCode}
                onChange={(e) => setHolooCode(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchHoloo()}
              />
              <Button
                variant="outlined"
                onClick={searchHoloo}
                disabled={searching || !holooCode.trim()}
              >
                {searching ? <CircularProgress size={18} /> : 'جست‌وجو در هلو'}
              </Button>
            </Stack>
            {found.length > 0 && (
              <Stack spacing={0.5}>
                {found.map((p) => (
                  <Stack
                    key={p.ErpCode}
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}
                  >
                    <Typography variant="body2">
                      {p.Name}{' '}
                      <Typography component="span" variant="caption" color="text.secondary">
                        ({p.Code})
                      </Typography>
                    </Typography>
                    <Button size="small" variant="contained" onClick={() => assign(p.ErpCode)}>
                      نگاشت به این
                    </Button>
                  </Stack>
                ))}
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>

      <Divider />
      {loading ? (
        <Box textAlign="center" py={3}>
          <CircularProgress size={26} />
        </Box>
      ) : !mappings.length ? (
        <Typography color="text.secondary" textAlign="center" py={3}>
          هنوز نگاشتی ثبت نشده است.
        </Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 700 } }}>
                <TableCell>SKU سایت</TableCell>
                <TableCell>ErpCode هلو</TableCell>
                <TableCell align="center">حذف</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {mappings.map((m) => (
                <TableRow key={m.sku} hover>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{m.sku}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{m.erpcode}</TableCell>
                  <TableCell align="center">
                    <Button size="small" color="error" onClick={() => remove(m.sku)}>
                      حذف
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
