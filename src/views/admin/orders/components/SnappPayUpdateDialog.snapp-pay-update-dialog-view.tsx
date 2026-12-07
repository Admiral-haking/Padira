'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import TrendingDownRoundedIcon from '@mui/icons-material/TrendingDownRounded';
import type { InvoiceLineView } from './InvoiceLinesTable';
import { formatToman } from '../constants';
import {
  type SnappPayUpdatePayload,
  type SnappPayUpdateSummary,
  toNonNegativeInt,
  toPositiveInt,
  seedDraft,
} from './snapppay-update-helpers';
import { SnappPayUpdateDialogProps } from './SnappPayUpdateDialog';

import type { useSnappPayUpdateDialogController } from './SnappPayUpdateDialog.snapp-pay-update-dialog-controller';

type Model = ReturnType<typeof useSnappPayUpdateDialogController>;

export function renderSnappPayUpdateDialog(model: Model) {
  const {
    open,
    lines,
    defaultCartId,
    defaultDiscountAmountToman,
    defaultExternalSourceAmountToman,
    defaultShippingAmountToman,
    defaultTaxAmountToman,
    initialPayload,
    originalAmountToman,
    isSubmitting,
    onClose,
    onSubmit,
    draft,
    setDraft,
    showAdvanced,
    setShowAdvanced,
    seedInputsRef,
    wasOpenRef,
    firstCart,
    summary,
    validationError,
    setCart,
    addItem,
    removeItem,
    updateItem,
    handleSubmit,
    reduction,
    amountValid,
    amountTone,
  } = model;
  return (
    <Dialog
      open={open}
      onClose={isSubmitting ? undefined : onClose}
      maxWidth="md"
      fullWidth
      slotProps={{ paper: { sx: { borderRadius: 1 } } }}
    >
      <DialogTitle sx={{ pb: 1.5 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 1,
              display: 'grid',
              placeItems: 'center',
              color: 'var(--mui-palette-primary-main)',
              bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.12)',
            }}
          >
            <ReceiptLongRoundedIcon />
          </Box>
          <Stack spacing={0.25}>
            <Typography variant="h6" fontWeight={800} lineHeight={1.2}>
              ویرایش فاکتور اسنپ‌پی
            </Typography>
            <Typography variant="caption" color="text.secondary">
              اقلام و مبالغ سبد را اصلاح کنید؛ مبلغ نهایی باید کمتر از مبلغ اولیه باشد.
            </Typography>
          </Stack>
        </Stack>
      </DialogTitle>

      <DialogContent
        dividers
        sx={{ bgcolor: 'rgba(var(--mui-palette-text-primaryChannel) / 0.015)' }}
      >
        <Stack spacing={2.5}>
          <Alert severity="warning" variant="outlined" sx={{ borderRadius: 1 }}>
            آپدیت اسنپ‌پی برگشت‌ناپذیر است. قبل از ارسال، مقادیر را دقیق بررسی کنید.
          </Alert>

          {/* ── Live summary ── */}
          <Paper
            elevation={0}
            sx={{
              p: { xs: 2, sm: 2.5 },
              borderRadius: 1,
              border: `1px solid rgba(var(--mui-palette-${amountTone}-mainChannel) / 0.3)`,
              bgcolor: 'background.paper',
            }}
          >
            <Grid container spacing={2} alignItems="center">
              <Grid size={{ xs: 6, sm: 3 }}>
                <Typography variant="caption" color="text.secondary">
                  مبلغ اولیه
                </Typography>
                <Typography
                  variant="subtitle1"
                  fontWeight={700}
                  sx={{
                    textDecoration: amountValid ? 'line-through' : 'none',
                    opacity: amountValid ? 0.7 : 1,
                  }}
                >
                  {formatToman(summary.originalAmountToman)}
                </Typography>
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <Typography variant="caption" color="text.secondary">
                  جمع سبد
                </Typography>
                <Typography variant="subtitle1" fontWeight={700}>
                  {formatToman(summary.cartsTotalToman)}
                </Typography>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      مبلغ نهایی آپدیت
                    </Typography>
                    <Typography
                      variant="h5"
                      fontWeight={900}
                      color={`var(--mui-palette-${amountTone}-main)`}
                    >
                      {formatToman(summary.amountToman)}
                    </Typography>
                  </Box>
                  {reduction > 0 && amountValid ? (
                    <Chip
                      icon={<TrendingDownRoundedIcon />}
                      label={`${formatToman(reduction)} کاهش`}
                      color="success"
                      variant="outlined"
                      size="small"
                    />
                  ) : null}
                </Stack>
              </Grid>
            </Grid>
          </Paper>

          {firstCart ? (
            <Stack spacing={1.5}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="subtitle1" fontWeight={800}>
                    اقلام سبد
                  </Typography>
                  <Chip size="small" label={firstCart.cartItems.length} />
                </Stack>
                <Button
                  startIcon={<AddRoundedIcon />}
                  size="small"
                  variant="outlined"
                  onClick={addItem}
                >
                  افزودن آیتم
                </Button>
              </Stack>

              {firstCart.cartItems.map((item, index) => {
                const rowTotal =
                  toPositiveInt(item.count, 1) * toNonNegativeInt(item.amountToman, 0);
                return (
                  <Paper
                    key={index}
                    variant="outlined"
                    sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 1 }}
                  >
                    <Stack spacing={1.5}>
                      <Stack direction="row" spacing={1} alignItems="flex-start">
                        <Box
                          sx={{
                            mt: 0.75,
                            minWidth: 26,
                            height: 26,
                            px: 0.5,
                            borderRadius: 1.5,
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: 13,
                            fontWeight: 700,
                            color: 'var(--mui-palette-primary-main)',
                            bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.1)',
                          }}
                        >
                          {index + 1}
                        </Box>
                        <TextField
                          size="small"
                          fullWidth
                          label="نام کالا"
                          value={item.name}
                          error={!item.name.trim()}
                          onChange={(event) => updateItem(index, { name: event.target.value })}
                        />
                        <Tooltip
                          title={
                            firstCart.cartItems.length <= 1
                              ? 'حداقل یک آیتم باید بماند'
                              : 'حذف آیتم'
                          }
                        >
                          <span>
                            <IconButton
                              color="error"
                              disabled={firstCart.cartItems.length <= 1}
                              onClick={() => removeItem(index)}
                            >
                              <DeleteRoundedIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </Stack>

                      <Grid container spacing={1.5}>
                        <Grid size={{ xs: 4, sm: 2 }}>
                          <TextField
                            size="small"
                            fullWidth
                            type="number"
                            label="تعداد"
                            value={item.count}
                            onChange={(event) =>
                              updateItem(index, { count: toPositiveInt(event.target.value, 1) })
                            }
                          />
                        </Grid>
                        <Grid size={{ xs: 8, sm: 5 }}>
                          <TextField
                            size="small"
                            fullWidth
                            type="number"
                            label="مبلغ واحد"
                            value={item.amountToman}
                            onChange={(event) =>
                              updateItem(index, {
                                amountToman: toNonNegativeInt(event.target.value, 0),
                              })
                            }
                            slotProps={{
                              input: {
                                endAdornment: <InputAdornment position="end">تومان</InputAdornment>,
                              },
                            }}
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 5 }}>
                          <Box
                            sx={{
                              height: '100%',
                              minHeight: 40,
                              px: 1.5,
                              borderRadius: 1.5,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              bgcolor: 'rgba(var(--mui-palette-text-primaryChannel) / 0.04)',
                            }}
                          >
                            <Typography variant="caption" color="text.secondary">
                              جمع ردیف
                            </Typography>
                            <Typography
                              variant="body2"
                              fontWeight={700}
                              sx={{ whiteSpace: 'nowrap' }}
                            >
                              {formatToman(rowTotal)}
                            </Typography>
                          </Box>
                        </Grid>
                      </Grid>

                      <Collapse in={showAdvanced} unmountOnExit>
                        <Grid container spacing={1.5}>
                          <Grid size={{ xs: 12, sm: 4 }}>
                            <TextField
                              size="small"
                              fullWidth
                              label="شناسه آیتم"
                              value={item.id}
                              onChange={(event) => updateItem(index, { id: event.target.value })}
                            />
                          </Grid>
                          <Grid size={{ xs: 6, sm: 4 }}>
                            <TextField
                              size="small"
                              fullWidth
                              label="دسته‌بندی"
                              value={item.category}
                              error={!item.category.trim()}
                              onChange={(event) =>
                                updateItem(index, { category: event.target.value })
                              }
                            />
                          </Grid>
                          <Grid size={{ xs: 6, sm: 4 }}>
                            <TextField
                              size="small"
                              fullWidth
                              type="number"
                              label="کمیسیون"
                              value={item.commissionType}
                              onChange={(event) =>
                                updateItem(index, {
                                  commissionType: toPositiveInt(event.target.value, 100),
                                })
                              }
                            />
                          </Grid>
                        </Grid>
                      </Collapse>
                    </Stack>
                  </Paper>
                );
              })}

              {/* ── Advanced cart settings ── */}
              <Button
                onClick={() => setShowAdvanced((value) => !value)}
                startIcon={<TuneRoundedIcon />}
                endIcon={
                  <ExpandMoreRoundedIcon
                    sx={{
                      transition: 'transform 0.2s',
                      transform: showAdvanced ? 'rotate(180deg)' : 'none',
                    }}
                  />
                }
                color="inherit"
                sx={{ alignSelf: 'flex-start', color: 'text.secondary' }}
              >
                تنظیمات پیشرفته سبد
              </Button>

              <Collapse in={showAdvanced} unmountOnExit>
                <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 1 }}>
                  <Grid container spacing={1.5}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                      <TextField
                        label="شناسه سبد"
                        size="small"
                        fullWidth
                        value={firstCart.cartId}
                        onChange={(event) =>
                          setCart((cart) => ({ ...cart, cartId: event.target.value }))
                        }
                      />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <TextField
                        label="هزینه ارسال"
                        type="number"
                        size="small"
                        fullWidth
                        value={firstCart.shippingAmountToman}
                        onChange={(event) =>
                          setCart((cart) => ({
                            ...cart,
                            shippingAmountToman: toNonNegativeInt(event.target.value, 0),
                          }))
                        }
                        slotProps={{
                          input: {
                            endAdornment: <InputAdornment position="end">تومان</InputAdornment>,
                          },
                        }}
                      />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <TextField
                        label="مالیات"
                        type="number"
                        size="small"
                        fullWidth
                        value={firstCart.taxAmountToman}
                        onChange={(event) =>
                          setCart((cart) => ({
                            ...cart,
                            taxAmountToman: toNonNegativeInt(event.target.value, 0),
                          }))
                        }
                        slotProps={{
                          input: {
                            endAdornment: <InputAdornment position="end">تومان</InputAdornment>,
                          },
                        }}
                      />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <TextField
                        label="تخفیف"
                        type="number"
                        size="small"
                        fullWidth
                        value={draft.discountAmountToman}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            discountAmountToman: toNonNegativeInt(event.target.value, 0),
                          }))
                        }
                        slotProps={{
                          input: {
                            endAdornment: <InputAdornment position="end">تومان</InputAdornment>,
                          },
                        }}
                      />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 4 }}>
                      <TextField
                        label="منبع خارجی"
                        type="number"
                        size="small"
                        fullWidth
                        value={draft.externalSourceAmountToman}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            externalSourceAmountToman: toNonNegativeInt(event.target.value, 0),
                          }))
                        }
                        slotProps={{
                          input: {
                            endAdornment: <InputAdornment position="end">تومان</InputAdornment>,
                          },
                        }}
                      />
                    </Grid>
                  </Grid>
                  <Alert severity="info" sx={{ mt: 1.5 }}>
                    هزینه ارسال و مالیات در فیلدهای مستقل اسنپ‌پی ارسال می‌شوند و جزو اقلام محصول
                    نیستند.
                  </Alert>
                </Paper>
              </Collapse>
            </Stack>
          ) : null}

          {validationError ? (
            <Alert severity="error" sx={{ borderRadius: 2 }}>
              {validationError}
            </Alert>
          ) : null}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={isSubmitting} color="inherit">
          انصراف
        </Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={isSubmitting || Boolean(validationError)}
        >
          ثبت آپدیت اسنپ‌پی
        </Button>
      </DialogActions>
    </Dialog>
  );
}
