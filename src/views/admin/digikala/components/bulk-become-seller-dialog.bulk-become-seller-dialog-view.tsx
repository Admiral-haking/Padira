'use client';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { Fragment, useEffect, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { TransferOutcomeDetails } from './transfer-outcome-details';
import { TransferSourceSnapshotPanel } from './transfer-source-snapshot-panel';
import { BulkProduct, RowStatus, ProgressRow, SourceVariant } from './bulk-become-seller-dialog';
import { formatDigikalaTransferDiagnostic } from '@/services/digikala/transfer-diagnostic';
import { normalizeDigikalaCreationRules } from '@/services/digikala/creation-contract';
import { TransferVariantSummary } from './transfer-variant-summary';
import {
  bulkSizeGuideKey,
  bulkVariantKey,
  bulkSizeGuideValues,
} from '@/services/digikala/bulk-transfer-size-guide';
import { summarizeTransferResults } from '@/services/digikala/transfer-ui-state';

import type { useBulkBecomeSellerDialogController } from './bulk-become-seller-dialog.bulk-become-seller-dialog-controller';

type Model = ReturnType<typeof useBulkBecomeSellerDialogController>;

export function renderBulkBecomeSellerDialog(model: Model) {
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const {
    open,
    onClose,
    products,
    sourceVendorId,
    vendors,
    setVendors,
    targetVendor,
    setTargetVendor,
    targetVendors,
    setTargetVendors,
    confirm,
    setConfirm,
    running,
    setRunning,
    rows,
    setRows,
    doneCount,
    setDoneCount,
    patchRow,
    variantsForProduct,
    run,
    pct,
    statusFa,
    statusColor,
    reconcileJob,
    retrySelection,
    retryPreviewOpen,
    setRetryPreviewOpen,
    retrying,
    resultKey,
    toggleRetrySelection,
    selectedRetryItems,
    retrySelected,
    previewing,
    previewReady,
    previewVariantCount,
    previewBlockedCount,
    previewTransfer,
    packageDimensionsByProduct,
    setPackageDimensionsByProduct,
    sourceSnapshots,
    destinationSnapshots,
    creationRulesByTarget,
    sizeGuideOverridesByTarget,
    setSizeGuideValue,
  } = model;
  const allResults = rows.flatMap((row) => row.variantResults ?? []);
  const resultSummary = summarizeTransferResults(allResults);
  const successCount = resultSummary.verified;
  const pendingCount = resultSummary.pending;
  const activeCount = resultSummary.active;
  const errorCount = resultSummary.failed;
  const selectedItems = selectedRetryItems();
  const copyError = async (item: (typeof allResults)[number]) => {
    const text = [
      formatDigikalaTransferDiagnostic({
        message: item.message,
        code: item.code,
        status: item.status,
        readbackVerified: item.readback?.verified,
      }),
    ]
      .filter(Boolean)
      .join(' | ');
    await navigator.clipboard?.writeText(text);
    toast.success('جزئیات خطا کپی شد');
  };
  return (
    <Dialog
      open={open}
      onClose={running || retrying ? undefined : onClose}
      maxWidth="lg"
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
            انتقال گروهی {products.length.toLocaleString('fa-IR')} محصول به پنل دیگر
          </Box>
        </Stack>
        <DialogCloseButton onClose={onClose} disabled={running || retrying} />
      </DialogTitle>
      <Divider />
      <DialogContent
        sx={{
          px: { xs: 1.25, sm: 3 },
          py: { xs: 1, sm: 2 },
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
        }}
      >
        <Stack spacing={{ xs: 1.25, sm: 2 }} sx={{ mt: 1, minWidth: 0 }}>
          <Stepper
            activeStep={running ? 2 : rows.length ? 3 : previewReady ? 1 : 0}
            alternativeLabel
            sx={{ '& .MuiStepLabel-label': { fontSize: { xs: '0.68rem', sm: '0.8rem' } } }}
          >
            {['انتخاب مقصد', 'پیش‌نمایش', 'اجرای انتقال', 'نتیجه و retry'].map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.25 }}>
            <Typography variant="caption" fontWeight={700} display="block" mb={0.5}>
              پنل‌های مقصد (یک یا چند مورد)
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={0.75} useFlexGap>
              {vendors.map((v) => (
                <FormControlLabel
                  key={v}
                  sx={{
                    m: 0,
                    px: 0.75,
                    border: '1px solid',
                    borderColor: targetVendors.includes(v) ? 'primary.main' : 'divider',
                    borderRadius: 1.5,
                    bgcolor: targetVendors.includes(v) ? 'primary.50' : 'background.paper',
                  }}
                  control={
                    <Checkbox
                      size="small"
                      checked={targetVendors.includes(v)}
                      onChange={(e) =>
                        setTargetVendors((current) =>
                          e.target.checked ? [...current, v] : current.filter((item) => item !== v),
                        )
                      }
                      disabled={running || previewing}
                    />
                  }
                  label={v}
                />
              ))}
            </Stack>
            {targetVendors.length > 0 && (
              <Stack direction="row" flexWrap="wrap" gap={0.5} useFlexGap sx={{ mt: 1 }}>
                {targetVendors.map((vendor) => (
                  <Chip
                    key={vendor}
                    size="small"
                    color="primary"
                    variant="outlined"
                    label={vendor}
                  />
                ))}
              </Stack>
            )}
            {!vendors.length && <Typography variant="caption">پنل مقصدی پیدا نشد.</Typography>}
            {vendors.length > 0 && !targetVendors.length && (
              <Alert severity="warning" sx={{ mt: 1 }}>
                برای ادامه حداقل یک پنل مقصد را انتخاب کنید.
              </Alert>
            )}
          </Box>

          <Alert severity="info">
            {products.length.toLocaleString('fa-IR')} محصول به{' '}
            {targetVendors.length.toLocaleString('fa-IR')} پنل مقصد منتقل می‌شود. نتیجهٔ هر پنل و هر
            واریانت بعد از خواندن مجدد مقصد نمایش داده می‌شود.
          </Alert>

          {running || doneCount > 0 ? (
            <Box>
              <Stack direction="row" justifyContent="space-between" mb={0.5}>
                <Typography variant="caption">
                  {doneCount.toLocaleString('fa-IR')} از {products.length.toLocaleString('fa-IR')}
                </Typography>
                <Typography variant="caption">{pct.toLocaleString('fa-IR')}٪</Typography>
              </Stack>
              <LinearProgress variant="determinate" value={pct} />
            </Box>
          ) : null}

          {previewReady && !rows.length && (
            <Alert severity={previewBlockedCount ? 'warning' : 'success'}>
              پیش‌نمایش آماده است: {products.length.toLocaleString('fa-IR')} محصول،{' '}
              {previewVariantCount.toLocaleString('fa-IR')} مورد واریانت/مقصد برای انتقال بررسی شد.
              {previewBlockedCount
                ? ` ${previewBlockedCount.toLocaleString('fa-IR')} ترکیب ناسازگار مسدود و ارسال نخواهد شد.`
                : ''}
            </Alert>
          )}

          {!previewReady && previewBlockedCount > 0 && !rows.length ? (
            <Alert severity="error">
              بعضی ترکیب‌های محصول–پنل هنوز اطلاعات اجباری ندارند. فیلدهای ناقص را در همین پنجره
              تکمیل کنید و دوباره پیش‌نمایش را بگیرید؛ مقدار حدسی ارسال نمی‌شود.
            </Alert>
          ) : null}

          {Object.keys(sourceSnapshots).length > 0 && (
            <Stack spacing={1}>
              {products.map((product) => (
                <TransferSourceSnapshotPanel
                  key={`source-snapshot-${product.product_id}`}
                  snapshot={sourceSnapshots[product.product_id] as any}
                  // Size and size-guide requirements belong to the selected
                  // destination rules. A source-only snapshot must not label
                  // a colored-only scarf/shawl as incomplete merely because
                  // Digikala did not expose a size field for it.
                  nonBlockingFields={['brand', 'package_dimensions', 'size', 'size_guide']}
                />
              ))}
            </Stack>
          )}

          {targetVendors.some((targetVendor) =>
            products.some((product) => {
              const rules = normalizeDigikalaCreationRules(
                creationRulesByTarget[bulkSizeGuideKey(product.product_id, targetVendor)],
              );
              return rules.sizeGuide.required && rules.sizeGuide.fields.length > 0;
            }),
          ) && (
            <Box sx={{ border: 1, borderColor: 'warning.main', borderRadius: 1, p: 1.25 }}>
              <Typography variant="caption" fontWeight={800} display="block" mb={0.5}>
                تکمیل راهنمای سایز مقصد
              </Typography>
              <Button
                variant="outlined"
                disabled={previewing || running || retrying || !targetVendors.length}
                onClick={() => void previewTransfer(true)}
                startIcon={previewing ? <CircularProgress size={18} /> : undefined}
                sx={{ minHeight: 44, mb: 1 }}
              >
                {previewing ? 'در حال تکمیل و بررسی فیلدها…' : 'تکمیل فیلدهای خالی با هوش مصنوعی'}
              </Button>
              <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                این اندازه‌ها معمولاً از listing مبدأ دیجی‌کالا قابل‌خواندن نیستند. فقط مقدار واقعی
                هر واریانت را وارد کنید؛ پس از تکمیل، دوباره «دریافت پیش‌نمایش» را بزنید.
              </Typography>
              <Stack spacing={1.25}>
                {products.flatMap((product) =>
                  targetVendors.map((targetVendor) => {
                    const rules = normalizeDigikalaCreationRules(
                      creationRulesByTarget[bulkSizeGuideKey(product.product_id, targetVendor)],
                    );
                    if (!rules.sizeGuide.required || !rules.sizeGuide.fields.length) return null;
                    const destinationVariants =
                      destinationSnapshots[bulkSizeGuideKey(product.product_id, targetVendor)]
                        ?.variants;
                    const sourceVariants = Array.isArray(destinationVariants)
                      ? (destinationVariants as Array<Record<string, unknown>>)
                      : Array.isArray(sourceSnapshots[product.product_id]?.variants)
                        ? (sourceSnapshots[product.product_id]?.variants as Array<
                            Record<string, unknown>
                          >)
                        : [];
                    return (
                      <Box
                        key={`size-guide-${product.product_id}-${targetVendor}`}
                        sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1 }}
                      >
                        <Typography
                          variant="body2"
                          fontWeight={700}
                          sx={{ overflowWrap: 'anywhere' }}
                        >
                          {product.title} · {targetVendor}
                        </Typography>
                        <Stack spacing={1} sx={{ mt: 1 }}>
                          {sourceVariants.map((variant) => {
                            const variantKey = bulkVariantKey(variant);
                            const initial = bulkSizeGuideValues(variant, rules.sizeGuide.fields);
                            const overrides =
                              sizeGuideOverridesByTarget[
                                bulkSizeGuideKey(product.product_id, targetVendor)
                              ]?.[variantKey] ?? {};
                            return (
                              <Box
                                key={variantKey}
                                sx={{ borderTop: 1, borderColor: 'divider', pt: 1 }}
                              >
                                <TransferVariantSummary variant={variant} />
                                <Typography variant="caption" dir="ltr" display="block">
                                  {variantKey ||
                                    String(variant.product_variant_id ?? 'واریانت نامشخص')}
                                </Typography>
                                <Stack
                                  direction={{ xs: 'column', sm: 'row' }}
                                  spacing={1}
                                  sx={{ mt: 0.5 }}
                                >
                                  {rules.sizeGuide.fields.map((field) => {
                                    const fieldId = String(field.id ?? '').trim();
                                    const required =
                                      field.required !== false && field.is_required !== false;
                                    return (
                                      <TextField
                                        key={fieldId}
                                        size="small"
                                        type="number"
                                        fullWidth
                                        label={`${String(field.title ?? field.name ?? fieldId)}${required ? ' *' : ''}`}
                                        value={overrides[fieldId] ?? initial[fieldId] ?? ''}
                                        inputProps={{
                                          inputMode: 'decimal',
                                          min: 0,
                                          step: 'any',
                                          dir: 'ltr',
                                        }}
                                        onChange={(event) =>
                                          setSizeGuideValue(
                                            product.product_id,
                                            targetVendor,
                                            variantKey,
                                            fieldId,
                                            event.target.value,
                                          )
                                        }
                                      />
                                    );
                                  })}
                                </Stack>
                              </Box>
                            );
                          })}
                        </Stack>
                      </Box>
                    );
                  }),
                )}
              </Stack>
            </Box>
          )}

          {previewReady && (
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.25 }}>
              <Typography variant="caption" fontWeight={800} display="block" mb={0.75}>
                ابعاد بسته‌بندی هر کالا
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                فقط مقدار واقعی را وارد کنید. اگر مقصد ابعاد را اجباری کند، کالای بدون ابعاد ارسال
                نمی‌شود.
              </Typography>
              <Stack spacing={1}>
                {products.map((product) => (
                  <Stack
                    key={product.product_id}
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1}
                  >
                    <Typography
                      variant="caption"
                      sx={{ minWidth: { sm: 260 }, alignSelf: 'center' }}
                    >
                      {product.title}
                    </Typography>
                    {(
                      [
                        ['weight', 'وزن'],
                        ['width', 'عرض'],
                        ['length', 'طول'],
                        ['height', 'ارتفاع'],
                      ] as const
                    ).map(([key, label]) => (
                      <TextField
                        key={key}
                        size="small"
                        type="number"
                        label={label}
                        value={packageDimensionsByProduct[product.product_id]?.[key] ?? ''}
                        inputProps={{
                          min: 0,
                          step: 'any',
                          inputMode: 'decimal',
                          dir: 'ltr',
                        }}
                        onChange={(event) =>
                          setPackageDimensionsByProduct((current) => ({
                            ...current,
                            [product.product_id]: {
                              ...current[product.product_id],
                              [key]: event.target.value,
                            },
                          }))
                        }
                        fullWidth
                      />
                    ))}
                  </Stack>
                ))}
              </Stack>
            </Box>
          )}

          {rows.length > 0 && (
            <Alert
              severity={
                errorCount
                  ? successCount || pendingCount
                    ? 'warning'
                    : 'error'
                  : pendingCount
                    ? 'warning'
                    : 'success'
              }
            >
              <Stack direction="row" flexWrap="wrap" gap={0.75} alignItems="center">
                <Typography variant="body2" fontWeight={700}>
                  خلاصه انتقال
                </Typography>
                <Chip
                  size="small"
                  color="success"
                  label={`${successCount.toLocaleString('fa-IR')} موفق`}
                />
                {pendingCount > 0 && (
                  <Chip
                    size="small"
                    color="warning"
                    label={`${pendingCount.toLocaleString('fa-IR')} نیازمند بررسی مجدد`}
                  />
                )}
                {activeCount > 0 && (
                  <Chip
                    size="small"
                    color="info"
                    label={`${activeCount.toLocaleString('fa-IR')} در حال پردازش`}
                  />
                )}
                <Chip
                  size="small"
                  color={errorCount ? 'error' : 'default'}
                  label={`${errorCount.toLocaleString('fa-IR')} خطادار`}
                />
                {targetVendors.map((vendor) => {
                  const panel = allResults.filter((item) => item.targetVendor === vendor);
                  return (
                    <Chip
                      key={vendor}
                      size="small"
                      variant="outlined"
                      label={`${vendor}: ${panel.filter((item) => item.ok).length}/${panel.length}`}
                    />
                  );
                })}
                {selectedItems.length > 0 && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="warning"
                    onClick={() => setRetryPreviewOpen(true)}
                    disabled={running || retrying}
                  >
                    retry انتخاب‌شده‌ها ({selectedItems.length.toLocaleString('fa-IR')})
                  </Button>
                )}
              </Stack>
            </Alert>
          )}

          {rows.length > 0 && (
            <TableContainer
              sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                maxHeight: { xs: 280, sm: 380 },
                overflowX: 'auto',
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                '& table': { minWidth: 620 },
                '& td, & th': { overflowWrap: 'anywhere', wordBreak: 'break-word' },
              }}
            >
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>محصول</TableCell>
                    <TableCell width={110}>وضعیت</TableCell>
                    <TableCell>توضیح</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((r) => (
                    <Fragment key={r.product_id}>
                      <TableRow key={r.product_id}>
                        <TableCell>
                          <Stack direction="row" alignItems="center" gap={0.5}>
                            <IconButton
                              size="small"
                              onClick={() =>
                                setExpanded((current) => ({
                                  ...current,
                                  [r.product_id]: !current[r.product_id],
                                }))
                              }
                              aria-label="نمایش جزئیات انتقال"
                            >
                              <ExpandMoreRoundedIcon
                                sx={{
                                  transform: expanded[r.product_id] ? 'rotate(180deg)' : 'none',
                                  transition: 'transform 150ms',
                                }}
                              />
                            </IconButton>
                            <Typography variant="caption">{r.title}</Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Typography
                            variant="caption"
                            sx={{ color: statusColor[r.status], fontWeight: 700 }}
                          >
                            {statusFa[r.status]}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" color="text.secondary">
                            {r.message || '—'}
                          </Typography>
                          <TransferOutcomeDetails items={r.variantResults ?? []} />
                        </TableCell>
                      </TableRow>
                      <TableRow key={`${r.product_id}-details`}>
                        <TableCell colSpan={3} sx={{ py: 0, bgcolor: 'action.hover' }}>
                          <Collapse in={Boolean(expanded[r.product_id])} unmountOnExit>
                            <Box sx={{ overflowX: 'auto', maxWidth: '100%' }}>
                              <Table
                                size="small"
                                sx={{
                                  my: 1,
                                  minWidth: 980,
                                  '& td, & th': {
                                    overflowWrap: 'anywhere',
                                    wordBreak: 'break-word',
                                    verticalAlign: 'top',
                                  },
                                }}
                              >
                                <TableHead>
                                  <TableRow>
                                    <TableCell padding="checkbox">retry</TableCell>
                                    <TableCell>پنل مقصد</TableCell>
                                    <TableCell>واریانت / کد</TableCell>
                                    <TableCell>رنگ / سایز</TableCell>
                                    <TableCell>تلاش</TableCell>
                                    <TableCell>operation ID</TableCell>
                                    <TableCell>read-back</TableCell>
                                    <TableCell>نتیجه</TableCell>
                                  </TableRow>
                                </TableHead>
                                <TableBody>
                                  {(r.variantResults ?? []).map((item, index) => (
                                    <TableRow
                                      key={`${r.product_id}-${item.targetVendor}-${item.product_variant_id ?? index}`}
                                    >
                                      <TableCell padding="checkbox">
                                        <Checkbox
                                          size="small"
                                          checked={retrySelection.includes(
                                            resultKey(r.product_id, item),
                                          )}
                                          onChange={() => toggleRetrySelection(r.product_id, item)}
                                          disabled={
                                            item.ok ||
                                            item.safeToRetry !== true ||
                                            running ||
                                            retrying
                                          }
                                          inputProps={{
                                            'aria-label': `انتخاب retry واریانت ${item.supplier_code ?? item.product_variant_id ?? ''}`,
                                          }}
                                        />
                                      </TableCell>
                                      <TableCell>{item.targetVendor}</TableCell>
                                      <TableCell>
                                        {item.product_variant_id ?? '—'}
                                        {item.supplier_code ? ` / ${item.supplier_code}` : ''}
                                      </TableCell>
                                      <TableCell>
                                        {item.color || '—'} / {item.size || '—'}
                                      </TableCell>
                                      <TableCell dir="ltr">{item.attempts ?? '—'}</TableCell>
                                      <TableCell dir="ltr" sx={{ maxWidth: 180 }}>
                                        <Typography
                                          variant="caption"
                                          sx={{ overflowWrap: 'anywhere' }}
                                        >
                                          {item.operationId ?? item.jobId ?? '—'}
                                        </Typography>
                                      </TableCell>
                                      <TableCell>
                                        <Chip
                                          size="small"
                                          color={
                                            item.readback?.verified === true
                                              ? 'success'
                                              : ['queued', 'accepted', 'running'].includes(
                                                    String(item.jobStatus),
                                                  )
                                                ? 'info'
                                                : item.readback?.pending === true
                                                  ? 'warning'
                                                  : 'error'
                                          }
                                          label={
                                            item.readback?.verified === true
                                              ? 'تأیید شد'
                                              : ['queued', 'accepted', 'running'].includes(
                                                    String(item.jobStatus),
                                                  )
                                                ? 'هنوز بررسی نشده'
                                                : item.readback?.pending === true
                                                  ? 'در انتظار'
                                                  : 'تأیید نشد'
                                          }
                                        />
                                      </TableCell>
                                      <TableCell>
                                        <Stack
                                          direction="row"
                                          alignItems="center"
                                          gap={0.5}
                                          flexWrap="wrap"
                                          sx={{ minWidth: 0 }}
                                        >
                                          <Chip
                                            size="small"
                                            color={
                                              ['queued', 'accepted', 'running'].includes(
                                                String(item.jobStatus),
                                              )
                                                ? 'info'
                                                : item.ok
                                                  ? 'success'
                                                  : item.outcome === 'pending_reconciliation'
                                                    ? 'warning'
                                                    : 'error'
                                            }
                                            label={
                                              ['queued', 'accepted', 'running'].includes(
                                                String(item.jobStatus),
                                              )
                                                ? item.jobStatus === 'running'
                                                  ? 'در حال اجرا'
                                                  : 'در صف'
                                                : item.ok
                                                  ? item.created === 'already_exists'
                                                    ? 'از قبل موجود'
                                                    : 'تأیید شد'
                                                  : item.outcome === 'pending_reconciliation'
                                                    ? 'در انتظار تأیید مجدد'
                                                    : 'خطا'
                                            }
                                          />
                                          <Typography
                                            variant="caption"
                                            color={
                                              item.ok
                                                ? 'success.main'
                                                : item.outcome === 'pending_reconciliation'
                                                  ? 'warning.dark'
                                                  : 'error.main'
                                            }
                                            fontWeight={700}
                                            sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
                                          >
                                            {formatDigikalaTransferDiagnostic({
                                              message: item.message,
                                              code: item.code,
                                              status: item.status,
                                              readbackVerified: item.readback?.verified,
                                            })}
                                          </Typography>
                                          {!item.ok &&
                                            item.outcome !== 'pending_reconciliation' && (
                                              <IconButton
                                                size="small"
                                                onClick={() => copyError(item)}
                                                aria-label="کپی جزئیات خطا"
                                              >
                                                <ContentCopyRoundedIcon fontSize="inherit" />
                                              </IconButton>
                                            )}
                                          {!item.ok &&
                                            item.outcome === 'pending_reconciliation' &&
                                            item.jobId && (
                                              <Button
                                                size="small"
                                                variant="outlined"
                                                onClick={() => void reconcileJob(item.jobId!)}
                                              >
                                                بررسی مجدد
                                              </Button>
                                            )}
                                        </Stack>
                                        {!item.ok && item.code ? (
                                          <Typography
                                            variant="caption"
                                            color="text.secondary"
                                            display="block"
                                          >
                                            دسته خطا: {item.code}
                                          </Typography>
                                        ) : null}
                                        {item.raw != null ? (
                                          <Box
                                            component="pre"
                                            sx={{
                                              mt: 0.5,
                                              mb: 0,
                                              maxWidth: '100%',
                                              maxHeight: 160,
                                              overflow: 'auto',
                                              direction: 'ltr',
                                              textAlign: 'left',
                                              whiteSpace: 'pre-wrap',
                                              fontSize: '0.68rem',
                                            }}
                                          >
                                            {JSON.stringify(item.raw, null, 2)}
                                          </Box>
                                        ) : null}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </Box>
                          </Collapse>
                        </TableCell>
                      </TableRow>
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          <FormControlLabel
            sx={{ alignItems: 'flex-start', m: 0, minWidth: 0 }}
            control={
              <Checkbox
                checked={confirm}
                onChange={(e) => setConfirm(e.target.checked)}
                disabled={running}
              />
            }
            label={
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                تأیید می‌کنم که این محصول‌ها روی پنل مقصد ثبت شوند.
              </Typography>
            }
          />
          <Typography variant="caption" color="warning.main">
            ⚠️ ثبت، روی فروشگاه زنده‌ی دیجی‌کالای مقصد نوشته می‌شود و چند دقیقه طول می‌کشد. پنجره را
            نبندید.
          </Typography>
        </Stack>
      </DialogContent>
      <Divider />
      <Stack
        component="nav"
        aria-label="عملیات انتقال گروهی"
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
        <Tooltip
          title={previewReady ? 'به‌روزرسانی پیش‌نمایش' : 'دریافت پیش‌نمایش'}
          placement="left"
        >
          <span>
            <IconButton
              aria-label={previewReady ? 'به‌روزرسانی پیش‌نمایش' : 'دریافت پیش‌نمایش'}
              onClick={() => void previewTransfer()}
              disabled={!targetVendor || running || previewing || !products.length}
              sx={{
                width: 48,
                height: 48,
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              {previewing ? <CircularProgress size={20} /> : <RefreshRoundedIcon />}
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="شروع انتقال گروهی" placement="left">
          <span>
            <IconButton
              aria-label="شروع انتقال گروهی"
              color="error"
              onClick={run}
              disabled={
                !targetVendor ||
                !confirm ||
                !previewReady ||
                running ||
                previewing ||
                !products.length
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
              {running ? <CircularProgress size={20} color="inherit" /> : <PlayArrowRoundedIcon />}
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      <Dialog
        open={retryPreviewOpen}
        onClose={() => (retrying ? undefined : setRetryPreviewOpen(false))}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>پیش‌نمایش retry انتقال</DialogTitle>
        <DialogContent dividers>
          <Alert severity="warning" sx={{ mb: 2 }}>
            فقط واریانت‌های زیر دوباره ارسال می‌شوند. واریانت‌های تأییدشده در این عملیات قرار
            نمی‌گیرند.
          </Alert>
          <Stack spacing={1}>
            {selectedItems.map(({ productId, title, item }) => (
              <Box
                key={`${productId}-${resultKey(productId, item)}`}
                sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1 }}
              >
                <Typography variant="body2" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                  {title}
                </Typography>
                <Typography variant="caption" dir="ltr" display="block">
                  {item.targetVendor} · {item.supplier_code ?? item.product_variant_id ?? '—'}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  وضعیت قبلی: {item.message || item.outcome || 'نامشخص'} · تلاش قبلی:{' '}
                  {item.attempts ?? 0}
                </Typography>
              </Box>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRetryPreviewOpen(false)} disabled={retrying}>
            انصراف
          </Button>
          <Button
            variant="contained"
            color="warning"
            onClick={() => void retrySelected()}
            disabled={retrying || !selectedItems.length}
            startIcon={retrying ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            تأیید و ارسال retry
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}
