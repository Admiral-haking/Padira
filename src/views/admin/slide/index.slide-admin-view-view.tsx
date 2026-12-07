'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import useRequestCache from '@/hooks/use-request-cache';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { toast } from 'sonner';
import MenuItem from '@mui/material/MenuItem';
import { Form, Field } from '@/components/hook-form';
import Splash from '@/components/splash';
import Chip from '@mui/material/Chip';
import {
  DEFAULT_SLIDE_DEVICE,
  DEFAULT_SLIDE_PLACEMENT,
  SLIDE_DEVICES,
  SLIDE_DEVICE_KEYS,
  SLIDE_PLACEMENTS,
  SLIDE_PLACEMENT_KEYS,
} from '@/content/slide-placements';
import {
  SlideListItem,
  SlideResponse,
  objectIdRegex,
  slideFormSchema,
  SlideFormValues,
  fetcher,
  formatDate,
  renderPreview,
} from './index';

import type { useSlideAdminViewController } from './index.slide-admin-view-controller';

type Model = ReturnType<typeof useSlideAdminViewController>;

export function renderSlideAdminView(model: Model) {
  const {
    formError,
    setFormError,
    deletingId,
    setDeletingId,
    error,
    isLoading,
    mutate,
    methods,
    handleSubmit,
    reset,
    isSubmitting,
    slides,
    onSubmit,
    activePlacement,
    activeDevice,
    showsDesktopField,
    showsMobileField,
    mobileFieldRequired,
    copyPrompt,
    editingId,
    startEdit,
    cancelEdit,
    togglingId,
    toggleActive,
  } = model;
  if (isLoading) {
    return <Splash />;
  }

  if (error) {
    const message = error instanceof Error ? error.message : 'خطا در دریافت اسلایدها';
    return <Alert severity="error">{message}</Alert>;
  }

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm('آیا از حذف این اسلاید مطمئن هستید؟');
    if (!confirmed) return;

    setDeletingId(id);
    setFormError(null);
    try {
      const response = await axiosRequest(`/api/slides/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      const result = await safeJson<{ ok?: boolean }>(response);
      if (!response.ok || !result.ok) {
        throw new Error(result.error || 'حذف اسلاید با خطا مواجه شد');
      }

      toast.success('اسلاید حذف شد.');
      if (editingId === id) cancelEdit();
      await mutate(
        (current) => ({
          ...current,
          data: (current?.data ?? []).filter((slide) => slide.id !== id),
        }),
        true,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'حذف اسلاید با خطا مواجه شد';
      setFormError(message);
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Stack
      spacing={3}
      sx={{ width: '100%', minWidth: 0, maxWidth: '100%', overflow: 'hidden', py: 4 }}
    >
      <Typography variant="h4">اسلایدها</Typography>

      {formError && <Alert severity="error">{formError}</Alert>}

      <Form methods={methods} onSubmit={onSubmit}>
        <Card
          id="slide-editor"
          sx={{
            minWidth: 0,
            scrollMarginTop: 16,
            '& .MuiTypography-root': { overflowWrap: 'anywhere' },
          }}
        >
          <CardHeader
            title={editingId ? 'ویرایش اسلاید' : 'اسلاید جدید'}
            subheader={
              editingId
                ? 'در حال ویرایش یک اسلاید موجود هستید. برای ساخت اسلاید تازه، «انصراف از ویرایش» را بزنید.'
                : 'دسکتاپ و موبایل می‌توانند اسلایدهای جدا داشته باشند؛ لازم نیست هر اسلاید هر دو نسخه را داشته باشد.'
            }
            action={
              editingId ? (
                <Button size="small" color="inherit" onClick={cancelEdit}>
                  انصراف از ویرایش
                </Button>
              ) : null
            }
          />
          <CardContent>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Field.Select name="placement" label="جایگاه نمایش *" fullWidth>
                  {SLIDE_PLACEMENT_KEYS.map((key) => (
                    <MenuItem key={key} value={key}>
                      {SLIDE_PLACEMENTS[key].label}
                    </MenuItem>
                  ))}
                </Field.Select>
              </Grid>

              {/* Lets one slot run a different rotation per viewport: a phone
                  hero with five slides and a desktop hero with two, each with
                  its own artwork and links. */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Field.Select
                  name="device"
                  label="نمایش در *"
                  fullWidth
                  helperText={activeDevice.hint}
                >
                  {SLIDE_DEVICE_KEYS.map((key) => (
                    <MenuItem key={key} value={key}>
                      {SLIDE_DEVICES[key].label}
                    </MenuItem>
                  ))}
                </Field.Select>
              </Grid>

              {/* Required sizes for the chosen slot, restated as the operator
                  switches placements. Every slot crops to fill and they have very
                  different shapes, so uploading hero artwork into the 40px promo
                  strip otherwise just yields an unreadable sliver. */}
              <Grid size={{ xs: 12 }}>
                <Alert severity="info" icon={false} sx={{ borderRadius: 1 }}>
                  <Stack spacing={0.5}>
                    <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
                      ابعاد پیشنهادی برای «{activePlacement.label}»
                    </Typography>
                    <Typography sx={{ fontSize: 13 }}>
                      دسکتاپ: {activePlacement.desktop} — موبایل: {activePlacement.mobile}
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                      حداقل وضوح: دسکتاپ {activePlacement.minDesktopSize[0]}×
                      {activePlacement.minDesktopSize[1]} — موبایل{' '}
                      {activePlacement.minMobileSize[0]}×{activePlacement.minMobileSize[1]}
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                      نسبت: دسکتاپ {activePlacement.desktopRatioLabel} — موبایل{' '}
                      {activePlacement.mobileRatioLabel} | فرمت: {activePlacement.formats} | سقف:{' '}
                      {activePlacement.maxUploadMB} مگابایت | نمایش:{' '}
                      {activePlacement.objectFit === 'contain'
                        ? 'بدون برش (contain)'
                        : 'پوشش کامل (cover)'}
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                      {activePlacement.hint}
                    </Typography>
                  </Stack>
                </Alert>
              </Grid>

              {showsDesktopField ? (
                <Grid size={{ xs: 12, md: 6 }}>
                  <Stack spacing={1}>
                    <Field.UploadImage
                      name="mediaDesktopId"
                      label="تصویر بنر دسکتاپ *"
                      helperText={`ابعاد پیشنهادی: ${activePlacement.desktop}. ${activePlacement.hint}`}
                      scope="gallery"
                      expectedAspectRatio={activePlacement.desktopRatio}
                      aspectRatioTolerance={0.06}
                      previewAspectRatio={activePlacement.desktopRatio}
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<ContentCopyIcon fontSize="small" />}
                      onClick={() => copyPrompt('desktop')}
                      sx={{ alignSelf: 'flex-start' }}
                    >
                      کپی پرامپت ساخت تصویر دسکتاپ
                    </Button>
                  </Stack>
                </Grid>
              ) : null}
              {showsMobileField ? (
                <Grid size={{ xs: 12, md: showsDesktopField ? 6 : 12 }}>
                  <Stack spacing={1}>
                    <Field.UploadImage
                      name="mediaMobileId"
                      label={mobileFieldRequired ? 'تصویر بنر موبایل *' : 'تصویر بنر موبایل'}
                      helperText={`ابعاد پیشنهادی: ${activePlacement.mobile}. ${activeDevice.hint}`}
                      scope="gallery"
                      expectedAspectRatio={activePlacement.mobileRatio}
                      aspectRatioTolerance={0.06}
                      previewAspectRatio={activePlacement.mobileRatio}
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<ContentCopyIcon fontSize="small" />}
                      onClick={() => copyPrompt('mobile')}
                      sx={{ alignSelf: 'flex-start' }}
                    >
                      کپی پرامپت ساخت تصویر موبایل
                    </Button>
                  </Stack>
                </Grid>
              ) : null}
              <Grid size={{ xs: 12, md: 6 }}>
                <Field.Text
                  name="href"
                  label="لینک مقصد *"
                  fullWidth
                  helperText="مثال: /store یا https://example.com"
                />
              </Grid>

              <Grid size={{ xs: 6, md: 3 }}>
                <Field.Text
                  name="position"
                  label="ترتیب"
                  type="number"
                  fullWidth
                  helperText="عدد کوچک‌تر جلوتر نمایش داده می‌شود"
                />
              </Grid>

              <Grid size={{ xs: 6, md: 3 }}>
                <Field.Switch
                  name="active"
                  label="فعال"
                  helperText="اسلاید غیرفعال در سایت نمایش داده نمی‌شود"
                />
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        <Stack
          direction="row"
          justifyContent="flex-end"
          alignItems="center"
          spacing={2}
          sx={{ mt: 2 }}
        >
          {isSubmitting && <CircularProgress size={24} />}
          {editingId ? (
            <Button color="inherit" onClick={cancelEdit} disabled={isSubmitting}>
              انصراف
            </Button>
          ) : null}
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {editingId ? 'ذخیره تغییرات' : 'ذخیره اسلاید'}
          </Button>
        </Stack>
      </Form>

      <Card sx={{ minWidth: 0, overflow: 'hidden' }}>
        <CardHeader title="لیست اسلایدها" />
        <CardContent sx={{ px: { xs: 1, sm: 2 }, overflow: 'hidden' }}>
          {slides.length === 0 ? (
            <Typography color="text.secondary">هنوز اسلایدی ثبت نشده است.</Typography>
          ) : (
            <Box sx={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <Table
                size="small"
                sx={{
                  minWidth: 1120,
                  '& th, & td': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell align="center">ترتیب</TableCell>
                    <TableCell>جایگاه</TableCell>
                    <TableCell>نمایش در</TableCell>
                    <TableCell>وضعیت</TableCell>
                    <TableCell>دسکتاپ</TableCell>
                    <TableCell>موبایل</TableCell>
                    <TableCell>لینک</TableCell>
                    <TableCell align="right">تاریخ ثبت</TableCell>
                    <TableCell align="right" sx={stickyActionCellSx}>
                      عملیات
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {slides.map((slide) => {
                    const device = slide.device ?? DEFAULT_SLIDE_DEVICE;
                    // A mobile-only slide has no desktop artwork, so its cell shows
                    // the placeholder dash rather than borrowing the mobile file
                    // and implying an export that does not exist.
                    const desktopPreview =
                      device === 'mobile' ? undefined : slide.mediaDesktopId || slide.mediaId;
                    const mobilePreview =
                      device === 'desktop'
                        ? undefined
                        : slide.mediaMobileId || slide.mediaDesktopId || slide.mediaId;

                    const isActive = slide.active !== false;

                    return (
                      // A retired slide is dimmed so the running order reads at a
                      // glance without having to scan the status column.
                      <TableRow key={slide.id} sx={{ opacity: isActive ? 1 : 0.55 }}>
                        <TableCell align="center">
                          <Typography sx={{ fontSize: 14, fontWeight: 700 }}>
                            {slide.position ?? 0}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          {/* Slides predating placements have none stored; the
                            loader treats those as hero, so label them the same
                            rather than showing a blank cell. */}
                          <Chip
                            size="small"
                            label={
                              SLIDE_PLACEMENTS[slide.placement ?? DEFAULT_SLIDE_PLACEMENT]?.label ??
                              SLIDE_PLACEMENTS[DEFAULT_SLIDE_PLACEMENT].label
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            variant={device === 'both' ? 'outlined' : 'filled'}
                            color={device === 'both' ? 'default' : 'secondary'}
                            label={SLIDE_DEVICES[device]?.label ?? SLIDE_DEVICES.both.label}
                          />
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            clickable
                            onClick={() => toggleActive(slide)}
                            disabled={togglingId === slide.id}
                            color={isActive ? 'success' : 'default'}
                            variant={isActive ? 'filled' : 'outlined'}
                            label={isActive ? 'فعال' : 'غیرفعال'}
                          />
                        </TableCell>
                        <TableCell>{renderPreview(desktopPreview)}</TableCell>
                        <TableCell>{renderPreview(mobilePreview)}</TableCell>
                        <TableCell sx={{ maxWidth: 220 }}>
                          <Box
                            component="a"
                            href={slide.href}
                            target="_blank"
                            rel="noreferrer"
                            sx={{ display: 'block', overflowWrap: 'anywhere' }}
                          >
                            {slide.href}
                          </Box>
                        </TableCell>
                        <TableCell align="right">{formatDate(slide.createdAt)}</TableCell>
                        <TableCell align="right" sx={stickyActionCellSx}>
                          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                            <IconButton
                              aria-label={`ویرایش اسلاید ${slide.href}`}
                              color={editingId === slide.id ? 'secondary' : 'default'}
                              onClick={() => startEdit(slide)}
                            >
                              <EditOutlinedIcon />
                            </IconButton>
                            <IconButton
                              aria-label={`حذف اسلاید ${slide.href}`}
                              color="error"
                              onClick={() => handleDelete(slide.id)}
                              disabled={deletingId === slide.id}
                            >
                              <DeleteOutlineIcon />
                            </IconButton>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}

const stickyActionCellSx = {
  position: 'sticky',
  left: 0,
  zIndex: 2,
  bgcolor: 'background.paper',
  borderInlineStart: '1px solid',
  borderColor: 'divider',
} as const;
