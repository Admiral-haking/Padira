'use client';

import { Box, Button, Chip, Divider, Paper, Stack, Typography } from '@mui/material';
import { AddRounded, EditRounded, QrCodeScannerRounded } from '@mui/icons-material';
import Link from 'next/link';

import type { LabelVariantRow } from '../labels-types';

const MARKET_LABELS: Record<string, string> = {
  digikala: 'دیجی‌کالا',
  snapp: 'اسنپ‌شاپ',
  basalaam: 'باسلام',
};

function fa(value: number | string) {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function Field({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" display="block">
        {label}
      </Typography>
      <Typography
        variant="body2"
        fontWeight={700}
        sx={{ direction: ltr ? 'ltr' : 'rtl', textAlign: 'start', wordBreak: 'break-all' }}
      >
        {value || '—'}
      </Typography>
    </Box>
  );
}

export default function ScannerResultCard({
  item,
  scannedCode,
  onAdd,
}: {
  item: LabelVariantRow;
  scannedCode: string;
  onAdd: () => void;
}) {
  const traits = [item.colorName, ...item.attributes.map((attr) => attr.value)]
    .filter(Boolean)
    .join(' · ');

  return (
    <Paper
      elevation={0}
      sx={{ p: 2, borderRadius: 2, border: 2, borderColor: 'success.light', bgcolor: 'success.50' }}
    >
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1} alignItems="flex-start" justifyContent="space-between">
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" fontWeight={900} sx={{ lineHeight: 1.35 }}>
              {item.title}
            </Typography>
            {traits && (
              <Typography variant="body2" color="text.secondary">
                {traits}
              </Typography>
            )}
          </Box>
          <Chip
            size="small"
            icon={<QrCodeScannerRounded />}
            label={scannedCode}
            sx={{ direction: 'ltr', fontFamily: 'monospace' }}
          />
        </Stack>

        <Divider />

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' },
            gap: 1.5,
          }}
        >
          <Field label="بارکد سایت" value={item.barcode ?? ''} ltr />
          <Field label="SKU" value={item.sku} ltr />
          <Field label="موجودی" value={fa(item.quantity)} />
          <Field
            label="قیمت"
            value={item.finalPrice ? `${item.finalPrice.toLocaleString('fa-IR')} تومان` : ''}
          />
        </Box>

        <Box>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
            کدهای فروشندگی
          </Typography>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {item.sellerCodes.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                این تنوع روی هیچ مارکت‌پلیسی ثبت نشده است.
              </Typography>
            )}
            {item.sellerCodes.map((seller) => (
              <Chip
                key={seller.service}
                size="small"
                color="info"
                variant="outlined"
                label={`${MARKET_LABELS[seller.service] ?? seller.service}: ${seller.code || seller.serviceVariantId || '—'}`}
              />
            ))}
          </Stack>
        </Box>

        <Stack direction="row" spacing={1}>
          <Button variant="contained" startIcon={<AddRounded />} onClick={onAdd}>
            افزودن به صف چاپ
          </Button>
          <Button
            component={Link}
            href={`/admin/catalog/products/save?id=${item.productId}`}
            target="_blank"
            variant="outlined"
            startIcon={<EditRounded />}
          >
            ویرایش کالا
          </Button>
          <Button
            component={Link}
            href={`/admin/catalog/variants?q=${encodeURIComponent(item.barcode || item.sku)}`}
            target="_blank"
            variant="outlined"
            startIcon={<EditRounded />}
          >
            ویرایش بارکد
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
