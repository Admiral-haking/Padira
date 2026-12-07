'use client';

import {
  Alert,
  Box,
  Button,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import type {
  MarketplaceCategoryTheme,
  MarketplaceVariantDraft,
} from './product-creation-contract';
import { validateMarketplaceVariantRows } from './product-creation-contract';
import { ProductCreationVariantGuidance } from './product-creation-variant-guidance';
import { ProductCreationVariantEditorRow } from './ProductCreationVariantEditorRow';
import { ProductCreationVariantCard } from './ProductCreationVariantCard';

type ProductCreationVariantEditorProps = {
  rows: MarketplaceVariantDraft[];
  theme: MarketplaceCategoryTheme;
  priceUnit?: string;
  onChange: (rows: MarketplaceVariantDraft[]) => void;
  disabled?: boolean;
};

const emptyRow = (): MarketplaceVariantDraft => ({
  supplierCode: '',
  sku: '',
  price: '',
  stock: '0',
  active: true,
  colorId: '',
  sizeId: '',
  attributes: [],
});

export function ProductCreationVariantEditor({
  rows,
  theme,
  priceUnit = 'تومان',
  onChange,
  disabled = false,
}: ProductCreationVariantEditorProps) {
  const issues = validateMarketplaceVariantRows(rows, theme);
  const issueMap = new Map(issues.map((item) => [item.row, item.issues]));
  return (
    <Stack spacing={1.5} id="variants" sx={{ scrollMarginTop: 96 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
        <Box>
          <Typography variant="subtitle1" fontWeight={800}>
            واریانت‌ها و کد فروشنده
          </Typography>
          <Typography variant="caption" color="text.secondary">
            هر ردیف به یک واریانت واقعی سایت متصل است؛ موجودی قابل‌فروش فقط برای ارسال به مقصد نمایش
            داده می‌شود.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={() => onChange([...rows, emptyRow()])}
          disabled={disabled}
          sx={{ minHeight: 44 }}
        >
          افزودن واریانت
        </Button>
      </Stack>
      {issues.length ? (
        <Alert severity="warning">
          {issues.length.toLocaleString('fa-IR')} ردیف هنوز برای پیش‌نمایش کامل نیست. کد، قیمت و
          مقادیر اجباری مقصد را تکمیل کنید.
        </Alert>
      ) : null}
      <ProductCreationVariantGuidance theme={theme} />
      <Box
        sx={{
          display: { xs: 'none', md: 'block' },
          overflowX: 'auto',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
        }}
      >
        <Table size="small" sx={{ minWidth: 980 }}>
          <TableHead>
            <TableRow>
              <TableCell>واریانت سایت</TableCell>
              <TableCell>کد فروشنده</TableCell>
              <TableCell>قیمت ({priceUnit})</TableCell>
              <TableCell>موجودی قابل‌فروش</TableCell>
              {theme === 'colored' ? <TableCell>شناسه رنگ</TableCell> : null}
              {theme === 'sized' ? <TableCell>شناسه سایز</TableCell> : null}
              <TableCell>وضعیت</TableCell>
              <TableCell align="center">عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row, index) => {
              return (
                <ProductCreationVariantEditorRow
                  key={row.localVariantId || `new-${index}`}
                  row={row}
                  index={index}
                  rows={rows}
                  theme={theme}
                  priceUnit={priceUnit}
                  disabled={disabled}
                  issues={issueMap.get(index) ?? []}
                  onChange={onChange}
                />
              );
            })}
          </TableBody>
        </Table>
      </Box>
      <Stack spacing={1.25} sx={{ display: { xs: 'flex', md: 'none' } }}>
        {rows.map((row, index) => (
          <ProductCreationVariantCard
            key={row.localVariantId || `mobile-new-${index}`}
            row={row}
            index={index}
            rows={rows}
            theme={theme}
            priceUnit={priceUnit}
            disabled={disabled}
            issues={issueMap.get(index) ?? []}
            onChange={onChange}
          />
        ))}
      </Stack>
    </Stack>
  );
}
