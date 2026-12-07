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
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { RefreshButton } from '@/components/refresh';
import { BslVendorOrdersResponse } from '@/services/basalaam/orders';
import { BslOrderDetails } from './order-details';
import { includesNormalizedSearch, normalizeSearchText } from '@/utils/text';
import { copyShippingText } from '@/orders/utils/shippingText';
import { statusColor } from './orders';

import type { useBslOrdersController } from './orders.bsl-orders-controller';

type Model = ReturnType<typeof useBslOrdersController>;

export function renderBslOrders(model: Model) {
  const {
    vendorId,
    loading,
    setLoading,
    cursor,
    setCursor,
    response,
    setResponse,
    tokenError,
    setTokenError,
    query,
    setQuery,
    deferredQuery,
    facets,
    setFacets,
    selected,
    setSelected,
    handleLoadInventory,
    handleCopyOrder,
    statusOptions,
    filtered,
    allIds,
    selectedCount,
    allSelected,
    toggleOne,
    handleBulkCopy,
  } = model;
  return (
    <Container maxWidth={false} sx={{ my: { xs: 1.5, md: 2 }, px: { xs: 1, md: 1.5 } }}>
      <ListFilterBar
        search={query}
        onSearchChange={setQuery}
        searchPlaceholder="فیلتر: نام/موبایل خریدار، عنوان کالا..."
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
              کپی آدرس گروهی
            </Button>
            <Button size="small" color="inherit" onClick={() => setSelected(new Set())}>
              لغو انتخاب
            </Button>
          </Stack>
        </Stack>
      )}

      {loading && <LinearProgress />}

      {tokenError && (
        <Stack
          direction="row"
          gap={1}
          alignItems="center"
          sx={{
            mb: 2,
            p: 2,
            bgcolor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.12)',
            borderRadius: 1,
          }}
        >
          <Typography color="error" variant="body2">
            ⚠️ توکن باسلام ثبت نشده یا منقضی شده است. برای استفاده از این بخش:
          </Typography>
          <Button
            variant="contained"
            color="warning"
            size="small"
            component={Link}
            href={`/admin/basalaam`}
          >
            رفتن به تنظیمات توکن
          </Button>
        </Stack>
      )}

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
              <TableCell width={44}>#</TableCell>
              <TableCell width="18%">خریدار</TableCell>
              <TableCell width="34%">آیتم ها</TableCell>
              <TableCell width="14%">مبلغ</TableCell>
              <TableCell width="14%">وضعیت</TableCell>
              <TableCell width="16%">مرسوله</TableCell>
              <TableCell width="16%">عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((item, i) => (
              <TableRow key={item.id} selected={selected.has(item.id)}>
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={selected.has(item.id)}
                    onChange={(e) => toggleOne(item.id, e.target.checked)}
                    inputProps={{ 'aria-label': `انتخاب سفارش ${item.id}` }}
                  />
                </TableCell>
                <TableCell>{i + 1}</TableCell>
                <TableCell>
                  <Stack>
                    <Typography variant="body2">{item.order?.customer?.recipient?.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {item.order?.customer?.recipient?.mobile}
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell>
                  {item.items.map((row, j) => (
                    <Typography key={j} variant="caption" display="block">
                      {row.title} × {row.quantity}
                    </Typography>
                  ))}
                </TableCell>
                <TableCell>{(item.total_items_price / 10).toLocaleString('fa-IR')} تومان</TableCell>
                <TableCell>
                  <Chip
                    label={item.status?.title || '-'}
                    color={statusColor(item.status?.id, item.status?.title)}
                    size="small"
                    variant="filled"
                    sx={{ fontWeight: 600, minWidth: 70 }}
                  />
                </TableCell>
                <TableCell>
                  {item.post_receipt?.tracking_code ? (
                    <Stack spacing={0.25}>
                      <Chip label="مرسوله ثبت شده" color="success" size="small" />
                      <Typography variant="caption" dir="ltr">
                        {item.post_receipt.tracking_code}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        شماره: {item.post_receipt.id}
                      </Typography>
                    </Stack>
                  ) : (
                    <Typography variant="caption" color="text.secondary">
                      ثبت نشده
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Stack direction="row" gap={1}>
                    <Orderly
                      buttonProps={{ variant: 'contained', size: 'small', children: 'جزئیات' }}
                      title={`جزئیات سفارش ${item.id}`}
                    >
                      <BslOrderDetails
                        order_id={item.id}
                        vendorId={vendorId}
                        items={item.items}
                        refresh={handleLoadInventory}
                      />
                    </Orderly>
                    <Button variant="outlined" size="small" onClick={() => handleCopyOrder(item)}>
                      کپی آدرس
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Stack direction="row" justifyContent="center" gap={2} sx={{ mt: 2 }}>
        {response.previous_cursor && (
          <Button onClick={() => setCursor(response.previous_cursor)}>قبلی</Button>
        )}
        {response.next_cursor && (
          <Button onClick={() => setCursor(response.next_cursor)}>بعدی</Button>
        )}
      </Stack>
    </Container>
  );
}
