'use client';

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Switch,
  TextField,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';

import JalaliDateField from '@/components/jalali-date-field';
import { faNumber } from '@/components/admin/admin-tokens';
import { PRICEABLE_SITES } from '@/catalog/site-labels';
import { VariantsBulkConfirmDialog } from './variants-bulk-confirm-dialog';
import { BulkApplyReportAlert } from './bulk-apply-report-alert';
import { BulkEditTargetsPanel } from './bulk-edit-targets-panel';
import { BulkEditPreview } from './bulk-edit-preview';
import { BulkDiscountTargets } from './bulk-discount-targets';
import { BulkDiscountFields } from './bulk-discount-fields';
import { BulkAttributeEditor } from './bulk-attribute-editor';

import type { useVariantsViewController } from './index.variants-view-controller';

type Model = ReturnType<typeof useVariantsViewController>;

/**
 * The three bulk-action dialogs: confirm-deactivate, group discount, group edit.
 *
 * Split out of `index.variants-view-view.tsx`, which was 1,199 lines — roughly a
 * fifth of it these modals, which have nothing to do with how a row is laid out.
 */
export function renderVariantsDialogs(model: Model) {
  const {
    bulkBusy,
    bulkConfirm,
    setBulkConfirm,
    bulkDiscountOpen,
    setBulkDiscountOpen,
    bulkDiscountTargets,
    setBulkDiscountTargets,
    bulkDiscountPercent,
    setBulkDiscountPercent,
    bulkDiscountFinalPrice,
    setBulkDiscountFinalPrice,
    bulkDiscountMode,
    setBulkDiscountMode,
    toggleBulkDiscountMode,
    bulkDiscountRoundTo,
    setBulkDiscountRoundTo,
    bulkDiscountLabel,
    setBulkDiscountLabel,
    bulkDiscountStartsAt,
    setBulkDiscountStartsAt,
    bulkDiscountEndsAt,
    setBulkDiscountEndsAt,
    bulkEditOpen,
    setBulkEditOpen,
    bulkEditTargets,
    setBulkEditTargets,
    bulkSiteTargets,
    setBulkSiteTargets,
    bulkVendorTargets,
    setBulkVendorTargets,
    bulkEditActive,
    setBulkEditActive,
    bulkEditPriceMode,
    setBulkEditPriceMode,
    bulkEditPriceValue,
    setBulkEditPriceValue,
    bulkEditPriceRound,
    setBulkEditPriceRound,
    bulkEditQuantity,
    setBulkEditQuantity,
    bulkAttributeKey,
    setBulkAttributeKey,
    bulkAttributeValue,
    setBulkAttributeValue,
    bulkAttributeMultiple,
    setBulkAttributeMultiple,
    toggleBulkEditTarget,
    resetBulkEditForm,
    applyBulkEdit,
    previewBulkEdit,
    bulkEditPreview,
    setBulkEditPreview,
    bulkOperationId,
    bulkJob,
    bulkApplyReport,
    rollbackBulkOperation,
    retryFailedBulkJob,
    bulkPresetName,
    setBulkPresetName,
    bulkPresets,
    loadBulkPresets,
    saveBulkPreset,
    loadBulkPreset,
    selectedCount,
    sync,
    setSync,
    toggleBulkDiscountTarget,
    applyBulkDiscount,
    applyBulkActive,
  } = model;
  const selectedVariants = model.variants.data.filter((item) => model.selectedIds.has(item._id));
  const boothOptions = {
    dgk: Array.from(
      new Set(selectedVariants.flatMap((item) => (item.dgk ?? []).map((row) => row.vendorId))),
    ),
    snp: Array.from(
      new Set(selectedVariants.flatMap((item) => (item.snp ?? []).map((row) => row.vendorId))),
    ),
    bsl: Array.from(
      new Set(selectedVariants.flatMap((item) => (item.bsl ?? []).map((row) => row.vendorId))),
    ),
  };
  return (
    <>
      <VariantsBulkConfirmDialog
        open={bulkConfirm !== null}
        busy={bulkBusy}
        selectedCount={selectedCount}
        onClose={() => setBulkConfirm(null)}
        onConfirm={() => applyBulkActive(false)}
        onLoadPresets={loadBulkPresets}
      />

      <Dialog
        open={bulkDiscountOpen}
        onClose={() => !bulkBusy && setBulkDiscountOpen(false)}
        maxWidth="md"
        fullWidth
        scroll="paper"
        sx={{
          '& .MuiDialog-paper': {
            m: { xs: 0.75, sm: 2 },
            width: { xs: 'calc(100% - 12px)', sm: 'calc(100% - 32px)' },
            maxHeight: 'calc(100dvh - 24px)',
          },
        }}
      >
        <DialogTitle>تخفیف گروهی انتخابی</DialogTitle>
        <DialogContent sx={{ px: { xs: 1.25, sm: 3 }, py: { xs: 1, sm: 2 } }}>
          <Stack gap={{ xs: 1.25, sm: 2 }} sx={{ pt: 1, minWidth: 0 }}>
            <BulkApplyReportAlert report={bulkApplyReport} />
            <Typography variant="body2" color="text.secondary">
              تخفیف روی {faNumber(selectedCount)} واریانت انتخاب‌شده اعمال می‌شود.
            </Typography>
            {bulkEditPreview.length > 0 ? (
              <Alert severity="info">
                پیش‌نمایش آماده است:{' '}
                {faNumber(bulkEditPreview.filter((x) => x.status === 'ready').length)} مورد آماده و{' '}
                {faNumber(bulkEditPreview.filter((x) => x.status !== 'ready').length)} مورد ردشده.
              </Alert>
            ) : null}
            <BulkDiscountTargets
              targets={bulkDiscountTargets}
              siteTargets={bulkSiteTargets}
              disabled={bulkBusy}
              onToggleTarget={toggleBulkDiscountTarget}
              onToggleSite={(key) => {
                setBulkEditPreview([]);
                setBulkSiteTargets((prev) =>
                  prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
                );
              }}
            />

            <BulkDiscountFields
              percent={bulkDiscountPercent}
              finalPrice={bulkDiscountFinalPrice}
              roundTo={bulkDiscountRoundTo}
              label={bulkDiscountLabel}
              startsAt={bulkDiscountStartsAt}
              endsAt={bulkDiscountEndsAt}
              disabled={bulkBusy}
              onPercentChange={setBulkDiscountPercent}
              onFinalPriceChange={setBulkDiscountFinalPrice}
              onRoundToChange={setBulkDiscountRoundTo}
              onLabelChange={setBulkDiscountLabel}
              onStartsAtChange={setBulkDiscountStartsAt}
              onEndsAtChange={setBulkDiscountEndsAt}
              onClearSiteDiscount={() => {
                setBulkDiscountPercent('0');
                setBulkDiscountFinalPrice('');
                setBulkDiscountTargets(['site']);
              }}
            />

            <BulkAttributeEditor
              attributeKey={bulkAttributeKey}
              attributeValue={bulkAttributeValue}
              multiple={bulkAttributeMultiple}
              disabled={bulkBusy}
              onKeyChange={(value) => {
                setBulkEditPreview([]);
                setBulkAttributeKey(value);
              }}
              onValueChange={(value) => {
                setBulkEditPreview([]);
                setBulkAttributeValue(value);
              }}
              onMultipleChange={setBulkAttributeMultiple}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkDiscountOpen(false)} disabled={bulkBusy}>
            انصراف
          </Button>
          <Button variant="contained" onClick={applyBulkDiscount} disabled={bulkBusy}>
            {bulkBusy ? <CircularProgress size={16} /> : 'اعمال تخفیف'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Comprehensive group edit: status / price / stock, applied to the site
        and/or each marketplace separately or all together. */}
      <Dialog
        open={bulkEditOpen}
        onClose={() => !bulkBusy && setBulkEditOpen(false)}
        maxWidth="lg"
        fullWidth
        scroll="paper"
        sx={{
          '& .MuiDialog-paper': {
            m: { xs: 0.75, sm: 2 },
            width: { xs: 'calc(100% - 12px)', sm: 'calc(100% - 32px)' },
            maxHeight: 'calc(100dvh - 24px)',
          },
        }}
      >
        <DialogTitle>ویرایش گروهی واریانت‌ها</DialogTitle>
        <DialogContent sx={{ px: { xs: 1.25, sm: 3 }, py: { xs: 1, sm: 2 } }}>
          <Stepper
            activeStep={bulkEditPreview.length > 0 ? 1 : 0}
            alternativeLabel
            sx={{ mb: 2, overflowX: 'auto', px: { xs: 4, sm: 0 } }}
          >
            {['انتخاب و تنظیم', 'بررسی پیش‌نمایش', 'اعمال نهایی'].map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
          <Stack gap={2} sx={{ pt: 1 }}>
            <BulkApplyReportAlert report={bulkApplyReport} />
            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                bgcolor: 'action.hover',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="body2" fontWeight={700}>
                {faNumber(selectedCount)} واریانت انتخاب شده است
              </Typography>
              <Typography variant="caption" color="text.secondary">
                فقط فیلدهای تکمیل‌شده تغییر می‌کنند؛ هر مقصد به‌صورت مستقل گزارش می‌شود. فعال‌سازی
                اسنپ‌شاپ و باسلام با موجودی امن انجام می‌شود و غیرفعال‌سازی موجودی را صفر می‌کند.
              </Typography>
            </Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <TextField
                size="small"
                label="نام preset"
                value={bulkPresetName}
                onChange={(event) => setBulkPresetName(event.target.value)}
              />
              <Button variant="outlined" onClick={() => void saveBulkPreset()} disabled={bulkBusy}>
                ذخیره preset
              </Button>
              <TextField
                select
                size="small"
                label="بارگذاری preset"
                value=""
                onChange={(event) => loadBulkPreset(event.target.value)}
                sx={{ minWidth: 180 }}
              >
                {bulkPresets.map((preset) => (
                  <MenuItem key={preset.name} value={preset.name}>
                    {preset.name}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            {(bulkOperationId || bulkJob) && (
              <Alert severity={bulkJob?.status === 'failed' ? 'error' : 'info'}>
                {bulkJob
                  ? `وضعیت عملیات: ${bulkJob.status}؛ ${bulkJob.progress?.completed ?? 0} از ${bulkJob.progress?.total ?? 0} انجام شده`
                  : 'عملیات گروهی ثبت شد و امکان rollback دارد.'}
                <Stack direction="row" gap={1} sx={{ mt: 1 }}>
                  {bulkJob?.status === 'failed' && (
                    <Button
                      size="small"
                      onClick={() => void retryFailedBulkJob()}
                      disabled={bulkBusy}
                    >
                      retry موارد ناموفق
                    </Button>
                  )}
                  {bulkOperationId && (
                    <Button
                      size="small"
                      color="warning"
                      onClick={() => void rollbackBulkOperation()}
                      disabled={bulkBusy}
                    >
                      rollback
                    </Button>
                  )}
                </Stack>
              </Alert>
            )}

            <BulkEditTargetsPanel
              siteTargets={bulkSiteTargets}
              platformTargets={bulkEditTargets}
              vendorTargets={bulkVendorTargets}
              boothOptions={boothOptions}
              busy={bulkBusy}
              onToggleSite={(key) => {
                setBulkEditPreview([]);
                setBulkSiteTargets((prev) =>
                  prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
                );
              }}
              onTogglePlatform={toggleBulkEditTarget}
              onVendorChange={(service, vendors) => {
                setBulkEditPreview([]);
                setBulkVendorTargets((prev) => {
                  const next = { ...prev };
                  if (vendors.length) next[service] = vendors;
                  else delete next[service];
                  return next;
                });
              }}
            />

            <TextField
              select
              label="وضعیت"
              value={bulkEditActive}
              onChange={(event) => (
                setBulkEditPreview([]),
                setBulkEditActive(event.target.value as 'none' | 'activate' | 'deactivate')
              )}
              disabled={bulkBusy}
              fullWidth
            >
              <MenuItem value="none">بدون تغییر</MenuItem>
              <MenuItem value="activate">فعال شود</MenuItem>
              <MenuItem value="deactivate">غیرفعال شود</MenuItem>
            </TextField>

            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <TextField
                select
                label="نوع تغییر قیمت"
                value={bulkEditPriceMode}
                onChange={(event) => (
                  setBulkEditPreview([]),
                  setBulkEditPriceMode(event.target.value as 'set' | 'increase' | 'decrease')
                )}
                disabled={bulkBusy}
                fullWidth
              >
                <MenuItem value="set">قیمت ثابت (تومان)</MenuItem>
                <MenuItem value="increase">افزایش درصدی</MenuItem>
                <MenuItem value="decrease">کاهش درصدی</MenuItem>
              </TextField>
              <TextField
                label={bulkEditPriceMode === 'set' ? 'قیمت جدید (تومان)' : 'درصد تغییر'}
                value={bulkEditPriceValue}
                onChange={(event) => (
                  setBulkEditPreview([]),
                  setBulkEditPriceValue(event.target.value)
                )}
                disabled={bulkBusy}
                helperText={
                  bulkEditPriceMode === 'set' ? 'خالی = بدون تغییر قیمت' : 'از قیمت فعلی هر واریانت'
                }
                inputProps={{ inputMode: 'decimal' }}
                fullWidth
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <TextField
                label="رند کردن قیمت"
                value={bulkEditPriceRound}
                onChange={(event) => (
                  setBulkEditPreview([]),
                  setBulkEditPriceRound(event.target.value)
                )}
                disabled={bulkBusy || bulkEditPriceMode === 'set'}
                helperText="برای تغییر درصدی؛ مثلا ۱۰۰۰ تومان"
                inputProps={{ inputMode: 'numeric' }}
                fullWidth
              />
              <TextField
                label="موجودی اصلی جدید"
                value={bulkEditQuantity}
                onChange={(event) => (
                  setBulkEditPreview([]),
                  setBulkEditQuantity(event.target.value)
                )}
                disabled={bulkBusy}
                // The targets above scope PRICE and وضعیت only. Quantity always
                // goes to the site ledger and from there to every linked
                // platform, so selecting «دیجی‌کالا» alone and typing a number
                // still rewrites the site's موجودی اصلی for every selected row.
                // That was buried in the shared caption under the chips; it
                // belongs on the field it actually surprises people about.
                helperText="خالی = بدون تغییر. موجودی همیشه روی سایت ثبت و به همهٔ پلتفرم‌های متصل ارسال می‌شود — مستقل از مقصدهای بالا."
                inputProps={{ inputMode: 'decimal' }}
                fullWidth
              />
            </Stack>

            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                bgcolor: 'rgba(156, 39, 176, 0.06)',
                border: '1px solid',
                borderColor: 'secondary.200',
              }}
            >
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                تخفیف گروهی
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={bulkDiscountMode}
                  onChange={(_, value) => value && toggleBulkDiscountMode(value)}
                  disabled={bulkBusy}
                  sx={{ alignSelf: 'center' }}
                >
                  <ToggleButton value="percent">درصد</ToggleButton>
                  <ToggleButton value="finalPrice">قیمت</ToggleButton>
                </ToggleButtonGroup>
                <TextField
                  label={bulkDiscountMode === 'percent' ? 'درصد تخفیف' : 'قیمت نهایی تخفیف'}
                  value={bulkDiscountPercent}
                  onChange={(e) => (setBulkEditPreview([]), setBulkDiscountPercent(e.target.value))}
                  disabled={bulkBusy || bulkDiscountMode !== 'percent'}
                  fullWidth
                />
                <TextField
                  label={
                    bulkDiscountMode === 'finalPrice'
                      ? 'قیمت نهایی تخفیف'
                      : 'قیمت نهایی (با انتخاب قیمت)'
                  }
                  value={bulkDiscountFinalPrice}
                  onChange={(e) => (
                    setBulkEditPreview([]),
                    setBulkDiscountFinalPrice(e.target.value)
                  )}
                  disabled={bulkBusy || bulkDiscountMode !== 'finalPrice'}
                  fullWidth
                />
                <Button
                  variant="outlined"
                  color="warning"
                  onClick={() => {
                    setBulkDiscountMode('percent');
                    setBulkDiscountPercent('0');
                    setBulkDiscountFinalPrice('');
                    setBulkEditTargets(['site']);
                    setBulkEditPreview([]);
                  }}
                  disabled={bulkBusy}
                  sx={{ minWidth: { sm: 170 } }}
                >
                  حذف تخفیف سایت
                </Button>
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} sx={{ mt: 1 }}>
                <TextField
                  label="رند تخفیف"
                  value={bulkDiscountRoundTo}
                  onChange={(e) => (setBulkEditPreview([]), setBulkDiscountRoundTo(e.target.value))}
                  disabled={bulkBusy || Boolean(bulkDiscountFinalPrice.trim())}
                  fullWidth
                />
                <TextField
                  label="برچسب تخفیف"
                  value={bulkDiscountLabel}
                  onChange={(e) => (setBulkEditPreview([]), setBulkDiscountLabel(e.target.value))}
                  disabled={bulkBusy}
                  fullWidth
                />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} sx={{ mt: 1 }}>
                <JalaliDateField
                  label="شروع تخفیف"
                  withTime
                  value={bulkDiscountStartsAt}
                  onChange={(v) => (setBulkEditPreview([]), setBulkDiscountStartsAt(v))}
                  disabled={bulkBusy}
                  fullWidth
                />
                <JalaliDateField
                  label="پایان تخفیف"
                  withTime
                  value={bulkDiscountEndsAt}
                  onChange={(v) => (setBulkEditPreview([]), setBulkDiscountEndsAt(v))}
                  disabled={bulkBusy}
                  fullWidth
                />
              </Stack>
              <Alert severity="info" sx={{ mt: 1 }}>
                فقط یکی از درصد یا قیمت نهایی را وارد کنید. سیستم در پیش‌نمایش قیمت پایه، مبلغ تخفیف
                و قیمت نهایی هر واریانت را جداگانه نشان می‌دهد و محدودیت مقصد انتخابی را قبل از
                اعمال بررسی می‌کند.
              </Alert>
            </Box>

            <BulkEditPreview rows={bulkEditPreview} />

            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                bgcolor: 'rgba(46, 125, 50, 0.06)',
                border: '1px solid',
                borderColor: 'success.200',
              }}
            >
              <FormControlLabel
                label="همگام‌سازی موجودی با مارکت‌پلیس‌ها"
                control={
                  <Switch checked={sync} onChange={(_, c) => setSync(c)} disabled={bulkBusy} />
                }
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setBulkEditOpen(false);
              resetBulkEditForm();
            }}
            disabled={bulkBusy}
          >
            انصراف
          </Button>
          <Button variant="outlined" onClick={() => void previewBulkEdit()} disabled={bulkBusy}>
            {bulkBusy ? <CircularProgress size={16} /> : 'پیش‌نمایش تغییرات'}
          </Button>
          <Button
            variant="contained"
            onClick={applyBulkEdit}
            disabled={bulkBusy || bulkEditPreview.length === 0}
          >
            {bulkBusy ? <CircularProgress size={16} /> : 'اعمال تغییرات'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
