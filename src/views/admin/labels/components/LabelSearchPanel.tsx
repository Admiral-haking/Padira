'use client';

import { useMemo } from 'react';
import Link from 'next/link';

import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Chip,
  FormControlLabel,
  IconButton,
  InputAdornment,
  LinearProgress,
  Paper,
  Pagination,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  AddRounded,
  DoneAllRounded,
  PlaylistAddRounded,
  RefreshRounded,
  SearchRounded,
  Inventory2Rounded,
  ExpandMoreRounded,
  EditRounded,
} from '@mui/icons-material';

import ZoomableImage from '@/components/zoomable-image';

import type { LabelVariantRow } from '../labels-types';

type Props = {
  query: string;
  setQuery: (value: string) => void;
  onlyWithBarcode: boolean;
  setOnlyWithBarcode: (value: boolean) => void;
  results: LabelVariantRow[];
  /** Product count: the API keeps every product's variants on one page. */
  total: number;
  /** Variant count that matched the active search/filter. */
  variantTotal: number;
  page: number;
  setPage: (page: number) => void;
  pageSize: number;
  isLoading: boolean;
  isValidating: boolean;
  error: unknown;
  refresh: () => void;
  queuedIds: Set<string>;
  addToQueue: (item: LabelVariantRow) => void;
  addManyToQueue: (items: LabelVariantRow[]) => void;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

function ResultRow({
  item,
  queued,
  onAdd,
  index,
}: {
  item: LabelVariantRow;
  queued: boolean;
  onAdd: () => void;
  index: number;
}) {
  const traits = [item.colorName, ...item.attributes.map((attr) => attr.value)]
    .filter(Boolean)
    .join(' · ');

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1.5}
      alignItems="center"
      sx={{
        width: '100%',
        minWidth: 0,
        overflow: 'visible',
        flexShrink: 0,
        position: 'relative',
        px: { xs: 1, sm: 1.5 },
        py: { xs: 1.25, sm: 1.5 },
        minHeight: 92,
        bgcolor: queued ? 'action.selected' : 'background.paper',
        borderRadius: 1,
        border: 1,
        borderColor: queued ? 'primary.light' : 'divider',
        alignItems: 'flex-start',
        transition: 'border-color 150ms, box-shadow 150ms',
        '&:hover': { borderColor: 'primary.main', boxShadow: 1 },
      }}
    >
      <Box sx={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere', width: '100%' }}>
        <Typography variant="caption" color="primary.main" fontWeight={800}>
          واریانت {fa(index + 1)}
        </Typography>
        <Typography
          variant="body2"
          color="text.primary"
          component="div"
          sx={{ mt: 0.25, fontWeight: 700 }}
        >
          {traits || 'واریانت بدون ویژگی ثبت‌شده'}
        </Typography>
        {item.attributes.length > 0 && (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
              gap: 0.5,
              mt: 0.75,
            }}
          >
            {item.attributes.map((attribute, attributeIndex) => (
              <Typography
                key={`${attribute.key}-${attributeIndex}`}
                variant="caption"
                color="text.secondary"
                sx={{ overflowWrap: 'anywhere' }}
              >
                {attribute.key}:{' '}
                <Box component="span" color="text.primary" fontWeight={700}>
                  {attribute.value}
                </Box>
              </Typography>
            ))}
          </Box>
        )}
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mt: 0.5 }}>
          <Chip
            size="small"
            variant="outlined"
            label={item.barcode ? `بارکد ${item.barcode}` : 'بدون بارکد'}
            color={item.barcode ? 'default' : 'warning'}
            sx={{
              height: 'auto',
              minHeight: 22,
              maxWidth: '100%',
              fontSize: 11,
              direction: 'ltr',
              '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
            }}
          />
          {item.sku && (
            <Chip
              size="small"
              variant="outlined"
              label={`SKU ${item.sku}`}
              sx={{
                height: 'auto',
                minHeight: 22,
                maxWidth: '100%',
                fontSize: 11,
                direction: 'ltr',
                '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
              }}
            />
          )}
          {item.sellerCodes.map((seller) => (
            <Chip
              key={seller.service}
              size="small"
              color="info"
              variant="outlined"
              label={`${seller.service === 'digikala' ? 'دیجی' : seller.service === 'snapp' ? 'اسنپ' : 'باسلام'} ${seller.code || seller.serviceVariantId || '—'}`}
              sx={{
                height: 'auto',
                minHeight: 22,
                maxWidth: '100%',
                fontSize: 11,
                '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
              }}
            />
          ))}
        </Stack>
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1} sx={{ mt: 1 }}>
          <Typography
            variant="caption"
            color={item.quantity > 0 ? 'success.main' : 'text.secondary'}
          >
            موجودی: {fa(item.quantity)} عدد
          </Typography>
          <Typography variant="caption" fontWeight={700}>
            قیمت نهایی: {fa(item.finalPrice)} تومان
          </Typography>
          {item.price !== item.finalPrice && (
            <Typography variant="caption" color="text.secondary">
              قیمت پایه: {fa(item.price)} تومان
            </Typography>
          )}
          {item.brand && <Typography variant="caption">برند: {item.brand}</Typography>}
          {(!item.active || item.productStatus !== 'active') && (
            <Typography variant="caption" color="warning.main">
              غیرفعال
            </Typography>
          )}
          {queued && (
            <Typography variant="caption" color="primary.main">
              در صف چاپ
            </Typography>
          )}
        </Stack>
      </Box>
      <Stack
        direction="row"
        spacing={0.25}
        sx={{ flexShrink: 0, alignSelf: { xs: 'flex-end', sm: 'flex-start' } }}
      >
        <Tooltip title="ویرایش بارکد این تنوع">
          <IconButton
            component={Link}
            href={`/admin/catalog/variants?q=${encodeURIComponent(item.barcode || item.sku)}`}
            target="_blank"
            aria-label={`ویرایش بارکد ${item.title}`}
            size="small"
          >
            <EditRounded fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={queued ? 'یک نسخهٔ دیگر به صف اضافه کن' : 'افزودن به صف چاپ'}>
          <IconButton
            aria-label={`افزودن ${item.title} به صف چاپ`}
            size="small"
            color={queued ? 'primary' : 'default'}
            onClick={onAdd}
          >
            {queued ? <DoneAllRounded fontSize="small" /> : <AddRounded fontSize="small" />}
          </IconButton>
        </Tooltip>
      </Stack>
    </Stack>
  );
}

function ProductGroup({
  title,
  items,
  queuedIds,
  addToQueue,
  addManyToQueue,
}: {
  title: string;
  items: LabelVariantRow[];
  queuedIds: Set<string>;
  addToQueue: (item: LabelVariantRow) => void;
  addManyToQueue: (items: LabelVariantRow[]) => void;
}) {
  const queued = items.filter((item) => queuedIds.has(item.variantId)).length;
  const withBarcode = items.filter((item) => Boolean(item.barcode)).length;
  return (
    <Accordion
      disableGutters
      elevation={0}
      defaultExpanded={false}
      sx={{
        width: '100%',
        minWidth: 0,
        border: 1,
        borderColor: 'divider',
        borderRadius: '10px !important',
        overflow: 'hidden',
        '&:before': { display: 'none' },
        '& .MuiAccordionSummary-content': { minWidth: 0, overflow: 'hidden' },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreRounded />}
        sx={{
          bgcolor: 'action.hover',
          minHeight: 80,
          minWidth: 0,
          '& .MuiAccordionSummary-content': { my: 1 },
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          spacing={1}
          sx={{ minWidth: 0, width: '100%' }}
        >
          <ZoomableImage
            src={items[0]?.imageId ? `/api/media/${items[0].imageId}` : undefined}
            alt={title}
            width={68}
            height={68}
            style={{ objectFit: 'cover', borderRadius: 4, border: '1px solid var(--border)' }}
          />
          <Inventory2Rounded color="primary" fontSize="small" />
          <Typography
            fontWeight={800}
            variant="body2"
            sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
          >
            {title}
          </Typography>
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            <Chip
              size="small"
              label={`${fa(items.length)} تنوع`}
              color="primary"
              variant="outlined"
            />
            <Chip
              size="small"
              label={`${fa(withBarcode)} بارکد`}
              color={withBarcode === items.length ? 'success' : 'default'}
              variant="outlined"
            />
            {queued > 0 && <Chip size="small" label={`${fa(queued)} در صف`} color="success" />}
          </Stack>
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ p: { xs: 1, md: 1.5 }, bgcolor: 'background.default' }}>
        <Stack spacing={1}>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ px: 0.25 }}
          >
            <Typography variant="caption" color="text.secondary">
              واریانت‌ها زیر همین کالا هستند؛ هر ردیف را جداگانه یا همه را یک‌جا به صف اضافه کنید.
            </Typography>
            <Button
              size="small"
              startIcon={<PlaylistAddRounded />}
              onClick={() => addManyToQueue(items)}
              aria-label={`افزودن همهٔ تنوع‌های ${title} به صف چاپ`}
            >
              افزودن همه
            </Button>
          </Stack>
          {items.map((item, index) => (
            <ResultRow
              key={item.variantId}
              item={item}
              index={index}
              queued={queuedIds.has(item.variantId)}
              onAdd={() => addToQueue(item)}
            />
          ))}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}

export default function LabelSearchPanel(props: Props) {
  const { results, queuedIds, addToQueue, addManyToQueue } = props;
  const productGroups = useMemo(() => {
    const groups = new Map<string, LabelVariantRow[]>();
    for (const item of results) {
      const current = groups.get(item.productId) ?? [];
      if (!current.some((entry) => entry.variantId === item.variantId)) {
        groups.set(item.productId, [...current, item]);
      }
    }
    return Array.from(groups.values());
  }, [results]);

  return (
    <Paper
      elevation={0}
      sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
    >
      <Stack spacing={1.5}>
        <Typography variant="subtitle1" fontWeight={800}>
          انتخاب کالا برای چاپ لیبل
        </Typography>
        <TextField
          size="small"
          fullWidth
          value={props.query}
          onChange={(event) => props.setQuery(event.target.value)}
          placeholder="نام کالا، برند، SKU یا بارکد…"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRounded fontSize="small" />
              </InputAdornment>
            ),
          }}
        />

        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={props.onlyWithBarcode}
                onChange={(event) => props.setOnlyWithBarcode(event.target.checked)}
              />
            }
            label={<Typography variant="body2">فقط دارای بارکد</Typography>}
          />
          <Box sx={{ flex: 1 }} />
          <Button
            size="small"
            startIcon={<PlaylistAddRounded />}
            disabled={!results.length}
            onClick={() => addManyToQueue(results)}
          >
            افزودن کالاهای این صفحه
          </Button>
          <Tooltip title="بارگذاری دوباره">
            <span>
              <IconButton size="small" onClick={props.refresh} disabled={props.isValidating}>
                <RefreshRounded fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        {(props.isLoading || props.isValidating) && <LinearProgress />}
        {Boolean(props.error) && (
          <Alert severity="error">
            {(props.error as Error)?.message ?? 'خطا در دریافت کالاها.'}
          </Alert>
        )}

        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
          {fa(productGroups.length)} کالا و {fa(results.length)} واریانت در این صفحه · نتیجهٔ
          جست‌وجو: {fa(props.total)} کالا / {fa(props.variantTotal)} تنوع
        </Typography>

        <Stack key={props.page} spacing={1.5} sx={{ px: 0.25 }}>
          {productGroups.map((items) => (
            <ProductGroup
              key={`${items[0].productId}-${items.map((item) => item.variantId).join('-')}`}
              title={items[0].title}
              items={items}
              queuedIds={queuedIds}
              addToQueue={addToQueue}
              addManyToQueue={addManyToQueue}
            />
          ))}
          {!props.isLoading && !props.error && results.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
              کالایی با این مشخصات پیدا نشد.
            </Typography>
          )}
          {!props.isLoading && !props.error && results.length > 0 && productGroups.length === 0 && (
            <Alert severity="warning">
              دادهٔ کالا دریافت شد اما گروه‌بندی قابل نمایش نیست. دوباره بارگذاری کنید.
            </Alert>
          )}
        </Stack>
        {props.total > props.pageSize && (
          <Pagination
            page={props.page}
            count={Math.ceil(props.total / props.pageSize)}
            onChange={(_, page) => props.setPage(page)}
            disabled={props.isLoading || props.isValidating}
            color="primary"
            size="small"
            siblingCount={0}
            sx={{ alignSelf: 'center' }}
          />
        )}
      </Stack>
    </Paper>
  );
}
