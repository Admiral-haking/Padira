'use client';

import JalaliDateField from '@/components/jalali-date-field';
import { PageJumper } from '@/components/search/pagination';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  LinearProgress,
  Link,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DialogCloseButton from './dialog-close-button';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { toman, n } from './insight-helpers';
import { PLP_STATUSES, PLP_STATUS_LABELS, type PlpItem } from './plp-spec-types';

import type { usePlpController } from './plp-spec.plp-controller';

type Model = ReturnType<typeof usePlpController>;

function PlpFormDialog({
  open,
  model,
  editing,
  onClose,
}: {
  open: boolean;
  model: Model;
  editing: PlpItem | null;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState('site_all');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [isAdPlp, setIsAdPlp] = useState(false);

  useEffect(() => {
    setTitle(editing?.title ?? '');
    setPlatform(editing?.platform ?? 'site_all');
    setStartAt((editing?.start_at ?? '').replace(' ', 'T').slice(0, 16));
    setEndAt((editing?.end_at ?? '').replace(' ', 'T').slice(0, 16));
    setIsAdPlp(Boolean(editing?.isadplp));
  }, [editing, open]);

  async function submit() {
    if (!title.trim() || !platform.trim() || !startAt || !endAt) {
      toast.error('عنوان، پلتفرم و بازهٔ زمانی لازم است');
      return;
    }
    const body = {
      title: title.trim(),
      platform: platform.trim(),
      startAt: new Date(startAt).toISOString(),
      endAt: new Date(endAt).toISOString(),
      isAdPLP: isAdPlp,
    };
    const promotionId = editing?.promotion_id ?? editing?.id;
    const ok =
      editing && promotionId
        ? await model.updatePlp({ promotion_id: Number(promotionId), ...body })
        : await model.createPlp(body);
    if (ok) onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        {editing ? 'ویرایش PLP' : 'ساخت PLP جدید'}
        <DialogCloseButton onClose={onClose} disabled={model.busy} />
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            size="small"
            label="عنوان"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            fullWidth
            autoFocus
          />
          <TextField
            size="small"
            label="پلتفرم"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            fullWidth
            helperText="مقدار مستند دیجی‌کالا: site_all"
          />
          <JalaliDateField
            size="small"
            label="شروع"
            withTime
            value={startAt}
            onChange={setStartAt}
            fullWidth
          />
          <JalaliDateField
            size="small"
            label="پایان"
            withTime
            value={endAt}
            onChange={setEndAt}
            fullWidth
          />
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={isAdPlp}
                onChange={(e) => setIsAdPlp(e.target.checked)}
              />
            }
            label={<Typography variant="caption">PLP تبلیغاتی</Typography>}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={model.busy}>
          لغو
        </Button>
        <Button variant="contained" onClick={submit} disabled={model.busy}>
          {model.busy ? <CircularProgress size={16} /> : editing ? 'ذخیره' : 'ساخت'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function PlpVariantsDialog({ model }: { model: Model }) {
  return (
    <Dialog
      open={model.detailId !== null}
      onClose={() => model.setDetailId(null)}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        واریانت‌های PLP {model.detailId ? `#${model.detailId}` : ''}
        <DialogCloseButton onClose={() => model.setDetailId(null)} disabled={model.busy} />
      </DialogTitle>
      <DialogContent dividers>
        {model.variantsLoading ? (
          <Stack spacing={1}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} height={48} />
            ))}
          </Stack>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox" />
                  <TableCell>کالا</TableCell>
                  <TableCell>قیمت فروش</TableCell>
                  <TableCell>قیمت مرجع</TableCell>
                  <TableCell>بازدید/فروش هفته</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {model.variants.map((variant) => {
                  const variantId = Number(variant.productvariantid);
                  return (
                    <TableRow key={variantId} hover>
                      <TableCell padding="checkbox">
                        <Checkbox
                          size="small"
                          checked={model.selectedVariants.has(variantId)}
                          onChange={(e) => model.toggleVariant(variantId, e.target.checked)}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {variant.productvarianttitle ?? variant.producttitle ?? '—'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {variant.categorytitle ?? ''}
                        </Typography>
                      </TableCell>
                      <TableCell>{toman(variant.sellingprice ?? 0)} ت</TableCell>
                      <TableCell>{toman(variant.rrpprice ?? 0)} ت</TableCell>
                      <TableCell>
                        {n(variant.lastweekproductviewcount ?? 0)} /{' '}
                        {n(variant.lastweeksalescount ?? 0)}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!model.variants.length && (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                        واریانتی در این PLP نیست.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>
      <DialogActions>
        <Button
          size="small"
          startIcon={<DownloadRoundedIcon fontSize="small" />}
          disabled={!model.detailId}
          onClick={() => model.detailId && model.exportPlp(model.detailId)}
        >
          خروجی اکسل
        </Button>
        <Box flex="1 1 auto" />
        <Button onClick={() => model.setDetailId(null)}>بستن</Button>
        <Button
          color="error"
          variant="outlined"
          disabled={!model.selectedVariants.size || model.busy}
          onClick={model.removeVariants}
        >
          حذف از PLP ({model.selectedVariants.size.toLocaleString('fa-IR')})
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** GET /pricing/plp — Promotion Landing Pages with their variants. */
export function renderPlp(model: Model) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PlpItem | null>(null);
  const isInitialLoading = model.loading && !model.items.length;

  return (
    <Box>
      {model.loading && <LinearProgress sx={{ mb: 1 }} />}

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 1.5 }}
      >
        <Stack>
          <Typography variant="h6" fontWeight={800}>
            صفحه‌های فرود پروموشن (PLP)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {model.totalRows.toLocaleString('fa-IR')} مورد — صفحه{' '}
            {model.page.toLocaleString('fa-IR')} از {model.totalPages.toLocaleString('fa-IR')}
          </Typography>
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button
            size="small"
            variant="outlined"
            startIcon={<DownloadRoundedIcon fontSize="small" />}
            onClick={model.downloadSample}
          >
            نمونهٔ اکسل
          </Button>
          <Button
            size="small"
            variant="contained"
            startIcon={<AddRoundedIcon fontSize="small" />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            PLP جدید
          </Button>
          <RefreshButton disabled={model.loading} onClick={model.load} />
        </Stack>
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} gap={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
        <TextField
          size="small"
          label="جست‌وجو"
          value={model.filters.search}
          onChange={(e) => {
            model.setFilters({ ...model.filters, search: e.target.value });
            model.setPage(1);
          }}
          placeholder="شناسه یا عنوان PLP"
          sx={{ flex: 1, minWidth: 200 }}
        />
        <TextField
          size="small"
          select
          label="وضعیت"
          value={model.filters.statuses}
          onChange={(e) => {
            model.setFilters({ ...model.filters, statuses: e.target.value });
            model.setPage(1);
          }}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">همه</MenuItem>
          {PLP_STATUSES.map((status) => (
            <MenuItem key={status} value={status}>
              {PLP_STATUS_LABELS[status] ?? status}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          select
          label="نوع"
          value={model.filters.isAdPlp}
          onChange={(e) => {
            model.setFilters({ ...model.filters, isAdPlp: e.target.value as never });
            model.setPage(1);
          }}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">همه</MenuItem>
          <MenuItem value="true">تبلیغاتی</MenuItem>
          <MenuItem value="false">عادی</MenuItem>
        </TextField>
      </Stack>

      {model.error && (
        <Typography variant="body2" color="error.main" sx={{ mb: 2 }}>
          {model.error}
        </Typography>
      )}

      {isInitialLoading && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} height={52} sx={{ borderRadius: 1 }} />
          ))}
        </Stack>
      )}

      <TableContainer
        sx={{
          display: isInitialLoading ? 'none' : 'block',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          overflowX: 'auto',
        }}
      >
        <Table size="small" sx={{ minWidth: 900 }}>
          <TableHead>
            <TableRow>
              <TableCell>عنوان</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell>بازه</TableCell>
              <TableCell>واریانت</TableCell>
              <TableCell>تخفیف کل</TableCell>
              <TableCell align="center">عملیات</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {model.items.map((item, index) => {
              const promotionId = Number(item.promotion_id ?? item.id ?? 0);
              return (
                <TableRow key={`${promotionId}-${index}`} hover>
                  <TableCell>
                    <Stack spacing={0.2}>
                      <Typography variant="body2" fontWeight={600}>
                        {item.title ?? '—'}
                      </Typography>
                      <Stack direction="row" gap={0.5} alignItems="center">
                        {item.isadplp && <Chip size="small" variant="outlined" label="تبلیغاتی" />}
                        {item.link && (
                          <Link href={item.link} target="_blank" rel="noreferrer" variant="caption">
                            مشاهدهٔ صفحه
                          </Link>
                        )}
                      </Stack>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      color={item.status === 'active' ? 'success' : 'default'}
                      label={PLP_STATUS_LABELS[item.status ?? ''] ?? item.status ?? '—'}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">
                      {String(item.start_at ?? '').slice(0, 16)} —{' '}
                      {String(item.end_at ?? '').slice(0, 16)}
                    </Typography>
                  </TableCell>
                  <TableCell>{n(item.variants_count ?? 0)}</TableCell>
                  <TableCell>{n(item.total_discount ?? 0)}٪</TableCell>
                  <TableCell align="center">
                    <Stack direction="row" gap={0.5} justifyContent="center">
                      <Button size="small" onClick={() => model.openDetail(promotionId)}>
                        واریانت‌ها
                      </Button>
                      <Button
                        size="small"
                        onClick={() => {
                          setEditing(item);
                          setFormOpen(true);
                        }}
                      >
                        ویرایش
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        startIcon={<DeleteRoundedIcon fontSize="small" />}
                        disabled={model.busy}
                        onClick={() => model.deletePlp(promotionId, item.title)}
                      >
                        حذف
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
            {!isInitialLoading && !model.items.length && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Typography variant="subtitle2" sx={{ py: 4 }}>
                    PLP‌ای با این فیلترها یافت نشد
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems="center"
        justifyContent="space-between"
        gap={1.5}
        sx={{ mt: 2 }}
      >
        <Divider sx={{ flex: 1, display: { xs: 'none', sm: 'block' } }} />
        <Pagination
          page={model.page}
          count={model.totalPages}
          siblingCount={1}
          boundaryCount={1}
          onChange={(_, value) => model.setPage(value)}
        />
        <PageJumper pages={model.totalPages} onJump={(value) => model.setPage(value)} />
      </Stack>

      <PlpFormDialog
        open={formOpen}
        model={model}
        editing={editing}
        onClose={() => setFormOpen(false)}
      />
      <PlpVariantsDialog model={model} />
    </Box>
  );
}
