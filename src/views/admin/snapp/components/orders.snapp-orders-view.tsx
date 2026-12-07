import Orderly from '@/components/orderly';
import { Get } from '@/services/http/client';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { RefreshButton } from '@/components/refresh';
import { SnappOrdersResponse } from '@/snapp/api/type';
import { copyShippingText } from '@/orders/utils/shippingText';
import { snappOrderAmount } from '@/snapp/utils/price';
import { includesNormalizedSearch, normalizeSearchText } from '@/utils/text';

import type { useSnappOrdersController } from './orders.snapp-orders-controller';

type Model = ReturnType<typeof useSnappOrdersController>;

export function renderSnappOrders(model: Model) {
  const {
    vendorId,
    snpVendorId,
    loading,
    setLoading,
    cursor,
    setCursor,
    query,
    setQuery,
    deferredQuery,
    facets,
    setFacets,
    selected,
    setSelected,
    response,
    setResponse,
    itemMeta,
    setItemMeta,
    metaFor,
    handleLoadInventory,
    handleCopyOrder,
    statusOptions,
    filtered,
    allIds,
    selectedCount,
    allSelected,
    toggleOne,
    handleBulkCopy,
    handleMarkShipped,
    handleReturnInventory,
  } = model;
  return (
    <Container maxWidth={false} sx={{ my: { xs: 1.5, md: 2 }, px: { xs: 1, md: 1.5 } }}>
      <ListFilterBar
        search={query}
        onSearchChange={setQuery}
        searchPlaceholder="فیلتر: شماره سفارش، نام/موبایل گیرنده..."
        resultCount={filtered.length}
        onClear={() => {
          setQuery('');
          setFacets({ status: [] });
        }}
        onFacetChange={(key, values) => setFacets((p) => ({ ...p, [key]: values }))}
        right={<RefreshButton onClick={handleLoadInventory} />}
        facets={
          statusOptions.length
            ? [{ key: 'status', label: 'وضعیت', value: facets.status, options: statusOptions }]
            : []
        }
      />

      {selectedCount > 0 && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 1.25,
            borderRadius: 2,
            bgcolor: 'action.selected',
            border: 1,
            borderColor: 'divider',
          }}
        >
          <Typography variant="body2" fontWeight={700}>
            {selectedCount.toLocaleString('fa-IR')} سفارش انتخاب شده
          </Typography>
          <Stack direction="row" gap={1}>
            <Button size="small" variant="contained" onClick={handleBulkCopy}>
              کپی متن گروهی
            </Button>
            <Button size="small" color="inherit" onClick={() => setSelected(new Set())}>
              لغو انتخاب
            </Button>
          </Stack>
        </Stack>
      )}

      {loading && <LinearProgress />}

      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  size="small"
                  checked={allSelected}
                  indeterminate={selectedCount > 0 && !allSelected}
                  disabled={allIds.length === 0}
                  onChange={(e) => setSelected(e.target.checked ? new Set(allIds) : new Set())}
                  inputProps={{ 'aria-label': 'انتخاب همه' }}
                />
              </TableCell>
              <TableCell width="18%">شماره سفارش</TableCell>
              <TableCell width="18%">وضعیت</TableCell>
              <TableCell width="10%">تعداد</TableCell>
              <TableCell width="12%">تعداد لغو شده</TableCell>
              <TableCell width="18%">مبلغ</TableCell>
              <TableCell width="20%"></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((item) => (
              <TableRow key={item.order_number} selected={selected.has(item.order_number)}>
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={selected.has(item.order_number)}
                    onChange={(e) => toggleOne(item.order_number, e.target.checked)}
                    inputProps={{ 'aria-label': `انتخاب سفارش ${item.order_number}` }}
                  />
                </TableCell>
                <TableCell>{item.order_number}</TableCell>
                <TableCell>
                  <Typography
                    variant="body2"
                    color={item.order_status === 'CONFIRMED' ? 'success.main' : 'error.main'}
                  >
                    {item.order_status}
                  </Typography>
                </TableCell>

                <TableCell>{item.items.reduce((t, c) => t + c.quantity, 0)}</TableCell>
                <TableCell>{item.items.reduce((t, c) => t + c.canceled_quantity, 0)}</TableCell>
                <TableCell>{(snappOrderAmount(item.items) / 10).toLocaleString()} تومان</TableCell>
                <TableCell align="right">
                  <Stack direction="row" gap={1} justifyContent="flex-end">
                    {response?.shipments?.[String(item.order_number)]?.trackingCode ? (
                      <Chip
                        size="small"
                        color="success"
                        label={`ارسال شد: ${response.shipments[String(item.order_number)].trackingCode}`}
                      />
                    ) : null}
                    <Button
                      size="small"
                      color="success"
                      variant="outlined"
                      onClick={() => handleMarkShipped(item.order_number)}
                    >
                      ثبت ارسال
                    </Button>
                    <Button
                      size="small"
                      color="warning"
                      variant="outlined"
                      onClick={() => handleReturnInventory(item.order_number)}
                    >
                      بازگشت موجودی
                    </Button>
                    <Button variant="outlined" size="small" onClick={() => handleCopyOrder(item)}>
                      کپی متن
                    </Button>
                    <Orderly
                      buttonProps={{
                        variant: 'contained',
                        size: 'small',
                        children: ' جزئیات',
                      }}
                      mountChildrenOnOpen
                      hideFinish
                      title={`جزئیات سفارش ${item.order_number}`}
                    >
                      <Stack gap={1}>
                        <Typography variant="body2">
                          گیرنده:{' '}
                          {[item.customer?.first_name, item.customer?.last_name]
                            .filter(Boolean)
                            .join(' ') || '-'}
                        </Typography>
                        <Typography variant="body2">
                          موبایل: {item.customer?.phone || item.customer?.address?.phone || '-'}
                        </Typography>
                        <Typography variant="body2">
                          آدرس:{' '}
                          {[
                            item.customer?.address?.province,
                            item.customer?.address?.city,
                            item.customer?.address?.address,
                          ]
                            .filter(Boolean)
                            .join('، ') || '-'}
                        </Typography>
                        <Typography variant="body2" color="success.main">
                          مرسوله: کد رهگیری را با «ثبت ارسال» ثبت کنید؛ اسنپ‌شاپ API مرسوله ارائه
                          نمی‌کند.
                        </Typography>

                        <Typography variant="subtitle2" sx={{ mt: 1 }}>
                          اقلام سفارش
                        </Typography>
                        <Stack
                          divider={<Box sx={{ borderTop: 1, borderColor: 'divider' }} />}
                          sx={{
                            border: 1,
                            borderColor: 'divider',
                            borderRadius: 1.5,
                            overflow: 'hidden',
                          }}
                        >
                          {item.items.map((row, i) => {
                            const meta = metaFor(row);
                            const net = row.quantity - (row.canceled_quantity || 0);
                            return (
                              <Stack
                                key={`${item.order_number}-${row.sku ?? row.vendor_product_info_id}-${i}`}
                                direction="row"
                                gap={1}
                                alignItems="center"
                                sx={{ p: 1 }}
                              >
                                <Box
                                  component="img"
                                  src={
                                    meta.imageId ? `/api/media/${meta.imageId}` : '/placeholder.jpg'
                                  }
                                  alt={meta.title}
                                  sx={{
                                    width: 44,
                                    height: 44,
                                    borderRadius: 1,
                                    objectFit: 'cover',
                                    flexShrink: 0,
                                    bgcolor: 'background.default',
                                  }}
                                />
                                <Stack sx={{ flex: 1, minWidth: 0 }}>
                                  <Typography variant="body2" fontWeight={700}>
                                    {meta.title}
                                  </Typography>
                                  {meta.summary ? (
                                    <Typography variant="caption" color="text.secondary">
                                      {meta.summary}
                                    </Typography>
                                  ) : null}
                                  <Typography variant="caption" color="text.secondary">
                                    کد: {row.sku || row.vendor_product_info_id}
                                  </Typography>
                                  <Button
                                    size="small"
                                    color="warning"
                                    sx={{ alignSelf: 'flex-start', mt: 0.5, minHeight: 32 }}
                                    onClick={() =>
                                      handleReturnInventory(item.order_number, {
                                        snpVariantId: row.vendor_product_info_id,
                                        title: meta.title,
                                        quantity: net,
                                      })
                                    }
                                  >
                                    بازگشت این ردیف
                                  </Button>
                                </Stack>
                                <Stack alignItems="flex-end" sx={{ flexShrink: 0 }}>
                                  <Chip
                                    size="small"
                                    color={net > 0 ? 'success' : 'default'}
                                    label={`${net} عدد`}
                                  />
                                  {row.canceled_quantity ? (
                                    <Typography variant="caption" color="error.main">
                                      لغو: {row.canceled_quantity}
                                    </Typography>
                                  ) : null}
                                </Stack>
                              </Stack>
                            );
                          })}
                        </Stack>

                        <Button variant="outlined" onClick={() => handleCopyOrder(item)}>
                          کپی متن ارسال
                        </Button>
                      </Stack>
                    </Orderly>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {!loading && filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={7}>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    textAlign="center"
                    sx={{ py: 3 }}
                  >
                    {query.trim()
                      ? `برای فیلتر «${query}» سفارشی یافت نشد.`
                      : 'سفارشی برای نمایش دریافت نشد.'}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <Stack direction="row" gap={2}>
        <Box flex="1 1 auto" />
        {!!response?.meta?.pagination.next_cursor && (
          <Button onClick={() => setCursor(response?.meta?.pagination.next_cursor)}>
            صفحه بعد
          </Button>
        )}
      </Stack>
    </Container>
  );
}
