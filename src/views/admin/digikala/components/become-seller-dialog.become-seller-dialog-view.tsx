'use client';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import DialogCloseButton from './dialog-close-button';
import { TransferOutcomeDetails, type TransferOutcomeItem } from './transfer-outcome-details';
import { BecomeSellerVariantTable } from './become-seller-dialog.variant-table';
import { TransferSourceSnapshotPanel } from './transfer-source-snapshot-panel';

import type { useBecomeSellerDialogController } from './become-seller-dialog.become-seller-dialog-controller';

type Model = ReturnType<typeof useBecomeSellerDialogController>;

export function renderBecomeSellerDialog(model: Model) {
  const {
    productId,
    productTitle,
    sourceVendorId,
    open,
    setOpen,
    closeDialog,
    vendors,
    setVendors,
    targetVendor,
    setTargetVendor,
    rows,
    setRows,
    loadingVariants,
    setLoadingVariants,
    preview,
    setPreview,
    creationRules,
    creationRulesWarning,
    creationRulesDeferred,
    previewing,
    previewElapsedSeconds,
    previewTimedOut,
    setPreviewing,
    submitting,
    setSubmitting,
    confirm,
    setConfirm,
    result,
    setResult,
    reset,
    updateRow,
    updateRowSizeGuide,
    getRowSizeGuideValue,
    call,
    prioritizeOperation,
    previewData,
    canSell,
    sizeGuideFields,
    sizeGuideRequired,
    missingSizeGuideCount,
    packageDimensions,
    sourceSnapshot,
    setPackageDimensions,
    validationErrors,
    hasValidationErrors,
  } = model;
  return (
    <>
      <Tooltip title="افزودن این محصول به پنل دیجی‌کالای دیگر">
        <Button
          size="small"
          variant="outlined"
          startIcon={<StorefrontRoundedIcon fontSize="small" />}
          onClick={() => {
            reset();
            setOpen(true);
          }}
        >
          افزودن به پنل دیگر
        </Button>
      </Tooltip>

      <Dialog
        open={open}
        onClose={submitting ? undefined : closeDialog}
        maxWidth="xl"
        fullWidth
        scroll="paper"
        sx={{
          '& .MuiDialog-paper': {
            m: { xs: 0.75, sm: 2 },
            width: { xs: 'calc(100% - 12px)', sm: 'calc(100% - 32px)' },
            maxHeight: 'calc(100dvh - 24px)',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            overflow: 'visible',
          },
        }}
      >
        <DialogTitle sx={{ position: 'relative', pr: 6, minWidth: 0 }}>
          <Stack direction="row" gap={1} alignItems="flex-start" sx={{ minWidth: 0 }}>
            <StorefrontRoundedIcon fontSize="small" />
            <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              افزودن «{productTitle}» به پنل دیگر
            </Box>
          </Stack>
          <DialogCloseButton onClose={closeDialog} disabled={submitting} />
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
          <Stack spacing={2} sx={{ mt: 1, minWidth: 0 }}>
            <TextField
              select
              size="small"
              label="پنل مقصد (فروشنده)"
              value={targetVendor}
              onChange={(e) => {
                setTargetVendor(e.target.value);
                reset();
              }}
              slotProps={{ select: { native: true } }}
              fullWidth
            >
              <option value="">انتخاب فروشنده مقصد…</option>
              {vendors.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </TextField>

            {canSell === false && (
              <Alert severity="warning">
                دیجی‌کالا فروش این محصول را برای پنل مقصد مجاز ندانست.
              </Alert>
            )}
            {canSell === true && (
              <Alert severity="success">پنل مقصد مجاز به فروش این محصول است.</Alert>
            )}
            {preview && (
              <Alert severity="info">
                پیش‌بررسی مقصد دریافت شد. فقط نتیجهٔ لازم نمایش داده می‌شود تا پاسخ حجیم دیجی‌کالا
                مرورگر را متوقف نکند.
              </Alert>
            )}
            {creationRulesWarning ? (
              <Alert
                severity="warning"
                action={
                  creationRulesDeferred ? (
                    <Button
                      size="small"
                      color="inherit"
                      onClick={() => void call('prepare')}
                      disabled={previewing || submitting || !targetVendor || !confirm}
                    >
                      ثبت اولیه و دریافت فیلدها
                    </Button>
                  ) : (
                    <Button
                      size="small"
                      color="inherit"
                      onClick={() => void call('preview')}
                      disabled={previewing || submitting || !targetVendor}
                    >
                      دریافت دوباره قوانین
                    </Button>
                  )
                }
              >
                {creationRulesWarning} برای ورود راهنمای سایز، ابتدا قوانین واقعی مقصد را دوباره
                دریافت کنید؛ کادرها فقط با شناسهٔ معتبر مقصد نمایش داده می‌شوند.
                {creationRulesDeferred ? ' ثبت اولیه فقط با تأیید شما انجام می‌شود.' : ''}
              </Alert>
            ) : null}
            {previewing ? (
              <Alert severity="info">
                در حال بررسی پنل مقصد… {previewElapsedSeconds.toLocaleString('fa-IR')} ثانیه گذشته
                است. این بررسی فقط خواندنی است؛ دوباره کلیک نکنید.
              </Alert>
            ) : null}
            <TransferSourceSnapshotPanel
              snapshot={sourceSnapshot as any}
              loading={loadingVariants}
              // Destination rules below this panel own size/guide requiredness.
              // Keep source completeness focused on fields the source can
              // authoritatively provide for every variant.
              nonBlockingFields={['brand', 'package_dimensions', 'size', 'size_guide']}
            />
            {previewTimedOut ? (
              <Alert severity="warning">
                بررسی قبلی پس از ۳۵ ثانیه متوقف شد و چیزی ثبت نشد. اکنون می‌توانید فقط یک‌بار دوباره
                تلاش کنید.
              </Alert>
            ) : null}
            {creationRules ? (
              <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1, minWidth: 0 }}>
                <Button
                  variant="outlined"
                  disabled={previewing || submitting || !targetVendor}
                  onClick={() => void call('preview', true)}
                  startIcon={previewing ? <CircularProgress size={18} /> : undefined}
                  sx={{ minHeight: 44, mb: 1 }}
                >
                  {previewing ? 'در حال تکمیل و بررسی فیلدها…' : 'تکمیل فیلدهای خالی با هوش مصنوعی'}
                </Button>
                <Typography variant="caption" fontWeight={800} display="block" mb={0.75}>
                  راهنمای واقعی فیلدهای مقصد
                </Typography>
                <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    color="primary"
                    label={`نوع تنوع: ${String(creationRules.variantTheme || 'نامشخص')}`}
                  />
                  {Array.isArray(creationRules.themes) &&
                    creationRules.themes.map((theme: any, index: number) => (
                      <Chip
                        key={`creation-theme-${theme?.id ?? index}`}
                        size="small"
                        variant="outlined"
                        label={`${theme?.title || theme?.type || 'ویژگی تنوع'} · ${theme?.id ?? 'بدون شناسه'}`}
                      />
                    ))}
                </Stack>
                {creationRules.sizeGuide &&
                typeof creationRules.sizeGuide === 'object' &&
                Array.isArray((creationRules.sizeGuide as any).fields) ? (
                  <Typography variant="caption" display="block" sx={{ mt: 0.75 }}>
                    راهنمای سایز: {(creationRules.sizeGuide as any).required ? 'اجباری' : 'اختیاری'}{' '}
                    — فیلدها:{' '}
                    {(creationRules.sizeGuide as any).fields
                      .map((field: any) => `${field?.title || field?.id || 'نامشخص'}`)
                      .join('، ') || 'در مقصد اعلام نشده'}
                  </Typography>
                ) : null}
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  sx={{ mt: 0.5 }}
                >
                  قبل از ثبت، کد فروشنده، شناسهٔ واقعی رنگ/سایز، راهنمای سایز و وضعیت فعال‌بودن هر
                  واریانت بررسی می‌شود؛ مقدار نامشخص به request ارسال نمی‌شود.
                </Typography>
              </Box>
            ) : null}

            <BecomeSellerVariantTable
              rows={rows}
              loadingVariants={loadingVariants}
              sizeGuideFields={sizeGuideFields}
              sizeGuideRequired={sizeGuideRequired}
              updateRow={updateRow}
              updateRowSizeGuide={updateRowSizeGuide}
              getRowSizeGuideValue={getRowSizeGuideValue}
              validationErrors={validationErrors}
            />

            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.25 }}>
              <Typography variant="caption" fontWeight={800} display="block" mb={0.75}>
                ابعاد بسته‌بندی کالا
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                در صورت درخواست مقصد، مقدار واقعی را وارد کنید؛ مقدار حدسی ارسال نمی‌شود.
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                {(
                  [
                    ['weight', 'وزن', 'گرم'],
                    ['width', 'عرض', 'سانتی‌متر'],
                    ['length', 'طول', 'سانتی‌متر'],
                    ['height', 'ارتفاع', 'سانتی‌متر'],
                  ] as const
                ).map(([key, label, unit]) => (
                  <TextField
                    key={key}
                    size="small"
                    type="number"
                    label={label}
                    value={packageDimensions[key] ?? ''}
                    inputProps={{ min: 0, step: 'any', inputMode: 'decimal', dir: 'ltr' }}
                    onChange={(event) =>
                      setPackageDimensions((current) => ({ ...current, [key]: event.target.value }))
                    }
                    slotProps={{ input: { endAdornment: <span>{unit}</span> } }}
                    fullWidth
                  />
                ))}
              </Stack>
            </Box>

            {missingSizeGuideCount > 0 ? (
              <Alert severity="warning">
                {missingSizeGuideCount.toLocaleString('fa-IR')} مقدار اجباری راهنمای سایز مقصد هنوز
                وارد نشده است؛ تا تکمیل آن‌ها انتقال ثبت نمی‌شود.
              </Alert>
            ) : null}

            {result && (
              <Alert severity={result.ok ? 'success' : 'error'}>
                <Typography variant="body2" fontWeight={700}>
                  {result.message}
                </Typography>
              </Alert>
            )}
            {result?.data && Array.isArray((result.data as { issues?: unknown }).issues) ? (
              <Alert severity="warning">
                <Typography variant="body2" fontWeight={700}>
                  اطلاعات لازم برای انتقال کامل نیست:
                </Typography>
                <Stack component="ul" spacing={0.25} sx={{ m: 0, mt: 0.5, pl: 2 }}>
                  {(result.data as { issues: unknown[] }).issues.map((issue, index) => {
                    const item =
                      issue && typeof issue === 'object' ? (issue as Record<string, unknown>) : {};
                    return (
                      <Typography
                        component="li"
                        variant="caption"
                        key={`${String(item.variantKey ?? 'product')}-${String(item.field ?? index)}`}
                      >
                        {item.variantKey ? `واریانت ${String(item.variantKey)}: ` : ''}
                        {String(item.message ?? 'فیلد نیازمند بررسی است')}
                      </Typography>
                    );
                  })}
                </Stack>
              </Alert>
            ) : null}
            {result?.data ? (
              Array.isArray((result.data as { variantResults?: unknown }).variantResults) ? (
                <TransferOutcomeDetails
                  items={
                    (result.data as { variantResults: unknown[] }).variantResults.filter(
                      (item): item is Record<string, unknown> =>
                        Boolean(item) && typeof item === 'object',
                    ) as TransferOutcomeItem[]
                  }
                />
              ) : null
            ) : null}

            <FormControlLabel
              sx={{ alignItems: 'flex-start', m: 0, minWidth: 0 }}
              control={
                <Checkbox checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
              }
              label={
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  تأیید می‌کنم که قیمت/موجودی/کد فروشنده درست است و روی پنل مقصد ثبت شود.
                </Typography>
              }
            />
            <Typography variant="caption" color="warning.main">
              ⚠️ ثبت، روی فروشگاه زنده‌ی دیجی‌کالای مقصد نوشته می‌شود. ابتدا «بررسی واجد شرایط» را
              بزنید.
            </Typography>
            {creationRulesDeferred && !creationRules ? (
              <Alert severity="info">
                دیجی‌کالا این فیلدها را قبل از ثبت فروشنده اعلام نمی‌کند. با فعال‌کردن تأیید بالا،
                «ثبت اولیه و دریافت فیلدها» فقط فروشنده را به محصول متصل می‌کند و هنوز هیچ واریانتی
                ساخته نمی‌شود.
              </Alert>
            ) : null}
          </Stack>
        </DialogContent>
        <Divider />
        <Stack
          component="nav"
          aria-label="عملیات انتقال تکی"
          spacing={1}
          sx={{
            position: 'absolute',
            left: { xs: 8, sm: -58 },
            top: '50%',
            transform: 'translateY(-50%)',
            zIndex: 4,
            p: 0.5,
            borderRadius: 6,
            bgcolor: 'background.paper',
            boxShadow: 4,
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Tooltip title="بررسی واجد شرایط" placement="left">
            <span>
              <IconButton
                aria-label="بررسی واجد شرایط"
                onClick={() => call('preview')}
                disabled={!targetVendor || previewing || submitting}
                sx={{ width: 48, height: 48, border: '1px solid', borderColor: 'divider' }}
              >
                {previewing ? <CircularProgress size={20} /> : <RefreshRoundedIcon />}
              </IconButton>
            </span>
          </Tooltip>
          {creationRulesDeferred && !creationRules ? (
            <Tooltip title="ثبت اولیه و دریافت فیلدهای سایز" placement="left">
              <span>
                <IconButton
                  aria-label="ثبت اولیه و دریافت فیلدهای سایز"
                  color="warning"
                  onClick={() => void call('prepare')}
                  disabled={
                    !targetVendor || !confirm || previewing || submitting || canSell === false
                  }
                  sx={{ width: 48, height: 48, border: '1px solid', borderColor: 'warning.main' }}
                >
                  <TuneRoundedIcon />
                </IconButton>
              </span>
            </Tooltip>
          ) : null}
          <Tooltip title="ثبت در پنل مقصد" placement="left">
            <span>
              <IconButton
                aria-label="ثبت در پنل مقصد"
                color="error"
                onClick={() => call('submit')}
                disabled={
                  !targetVendor ||
                  !confirm ||
                  submitting ||
                  !rows.length ||
                  hasValidationErrors ||
                  !preview ||
                  (Boolean(creationRulesWarning) && !creationRulesDeferred) ||
                  canSell === false ||
                  missingSizeGuideCount > 0
                }
                sx={{
                  width: 48,
                  height: 48,
                  color: 'common.white',
                  bgcolor: 'error.main',
                  '&:hover': { bgcolor: 'error.dark' },
                  '&.Mui-disabled': {
                    color: 'action.disabled',
                    bgcolor: 'action.disabledBackground',
                  },
                }}
              >
                {submitting ? (
                  <CircularProgress size={20} color="inherit" />
                ) : (
                  <PlayArrowRoundedIcon />
                )}
              </IconButton>
            </span>
          </Tooltip>
          {result &&
          ['queued', 'accepted'].includes(
            String((result.data as { status?: unknown } | undefined)?.status ?? ''),
          ) ? (
            <Tooltip title="اولویت‌دادن به این انتقال" placement="left">
              <span>
                <IconButton
                  aria-label="اولویت‌دادن به این انتقال"
                  color="warning"
                  onClick={() => void prioritizeOperation()}
                  sx={{ width: 48, height: 48, border: '1px solid', borderColor: 'warning.main' }}
                >
                  <TuneRoundedIcon />
                </IconButton>
              </span>
            </Tooltip>
          ) : null}
        </Stack>
        {result &&
        !result.ok &&
        (result.data as { safeToRetry?: unknown } | undefined)?.safeToRetry === false ? (
          <Alert severity="warning" sx={{ mx: { xs: 1.25, sm: 3 }, mb: 1 }}>
            نتیجه ممکن است در دیجی‌کالا ثبت شده باشد؛ retry تا پایان تطبیق غیرفعال است.
          </Alert>
        ) : null}
      </Dialog>
    </>
  );
}
