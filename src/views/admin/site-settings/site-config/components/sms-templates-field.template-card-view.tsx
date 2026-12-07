'use client';
import {
  AddRounded,
  ExpandMoreRounded,
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  AutoAwesomeRounded,
  DeleteOutlineRounded,
  InfoOutlined,
  LocalShippingRounded,
  LoginRounded,
  ReceiptLongRounded,
  ShoppingBagRounded,
} from '@mui/icons-material';
import {
  Avatar,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  Divider,
  IconButton,
  Link,
  Paper,
  Stack,
  Tooltip,
  Typography,
  Grid,
} from '@mui/material';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { RHFAutocomplete, RHFTextField } from '@/components/hook-form';
import type { SiteConfigFormValues, SmsTemplateVariableFormValue } from '../site-config-form';
import type { SmsTemplatePreset } from '../sms-template-presets';
import { SMS_TEMPLATE_PRESETS } from '../sms-template-presets';
import {
  SmsTemplatesFieldProps,
  GHASEDAK_DOC_URL,
  TEMPLATE_ICON_MAP,
  TemplateCardProps,
} from './sms-templates-field';

import type { useTemplateCardController } from './sms-templates-field.template-card-controller';

type Model = ReturnType<typeof useTemplateCardController>;

export function renderTemplateCard(model: Model) {
  const {
    preset,
    disabled,
    control,
    setValue,
    namePrefix,
    variablesName,
    templateField,
    messageField,
    Icon,
    templateValue,
    currentVariables,
    fields,
    append,
    remove,
    move,
    isActive,
    availableOptions,
    handleInsertValue,
    handleApplyRecommended,
    previewPairs,
  } = model;
  return (
    <Card
      variant="outlined"
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderColor: isActive ? 'success.light' : undefined,
      }}
    >
      <Accordion
        defaultExpanded={isActive || preset.kind === 'loginCode'}
        disableGutters
        elevation={0}
      >
        <AccordionSummary expandIcon={<ExpandMoreRounded />} sx={{ px: 1.5 }}>
          <Stack direction="row" spacing={1} alignItems="center" width="100%">
            <Avatar
              sx={{
                width: 32,
                height: 32,
                bgcolor: isActive ? 'success.light' : 'primary.light',
                color: isActive ? 'success.dark' : 'primary.dark',
              }}
            >
              <Icon fontSize="small" />
            </Avatar>
            <Box flexGrow={1}>
              <Typography variant="subtitle2" fontWeight={700}>
                {preset.title}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {preset.summary}
              </Typography>
            </Box>
            <Chip
              label={isActive ? 'فعال' : 'غیرفعال'}
              size="small"
              color={isActive ? 'success' : 'default'}
              variant="outlined"
            />
          </Stack>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0 }}>
          <CardContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {preset.helperText ? (
              <Paper
                variant="outlined"
                sx={{ p: 1.5, bgcolor: 'rgba(var(--mui-palette-primary-lightChannel) / 0.08)' }}
              >
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <InfoOutlined sx={{ color: 'text.secondary', fontSize: 18, mt: '2px' }} />
                  <Typography variant="body2" color="text.secondary">
                    {preset.helperText}
                  </Typography>
                </Stack>
              </Paper>
            ) : null}

            <Paper variant="outlined" sx={{ p: 1.25, bgcolor: 'background.default' }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.75 }}>
                راهنمای متغیرها — پیش از قراردادن در متن قالب
              </Typography>
              <Stack spacing={0.5}>
                {preset.fields.map((field) => (
                  <Typography key={field.key} variant="caption" color="text.secondary">
                    <Box
                      component="span"
                      dir="ltr"
                      sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'text.primary' }}
                    >
                      {'{' + field.key + '}'}
                    </Box>
                    {' — '}
                    {field.description ?? field.label}
                    {field.sample ? `؛ نمونه: ${field.sample}` : ''}
                  </Typography>
                ))}
              </Stack>
            </Paper>

            <Stack spacing={1}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography variant="subtitle2" fontWeight={600}>
                  داده‌های قابل استفاده
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  روی هر مورد کلیک کنید تا به انتهای لیست پارامترها اضافه شود.
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {preset.fields.map((field) => (
                  <Tooltip
                    key={field.key}
                    title={
                      <Box>
                        <Typography variant="body2" fontWeight={600}>
                          {field.label}
                        </Typography>
                        {field.description ? (
                          <Typography variant="caption" display="block">
                            {field.description}
                          </Typography>
                        ) : null}
                        {field.sample ? (
                          <Typography variant="caption" color="text.secondary">
                            مثال: {field.sample}
                          </Typography>
                        ) : null}
                      </Box>
                    }
                  >
                    <Chip
                      label={field.label}
                      size="small"
                      color={field.optional ? 'default' : 'primary'}
                      variant={field.optional ? 'outlined' : 'filled'}
                      onClick={() => handleInsertValue(field.key)}
                      clickable
                      disabled={disabled}
                    />
                  </Tooltip>
                ))}
              </Stack>
            </Stack>

            <RHFTextField
              name={templateField}
              label="نام قالب در Ghasedak"
              placeholder="مثال: OrderConfirmation"
              helperText="دقیقا مطابق نامی که در داشبورد Ghasedak ثبت کرده‌اید."
              disabled={disabled}
              inputProps={{ dir: 'ltr' }}
            />

            {preset.kind === 'loginCode' ? (
              <Paper
                variant="outlined"
                sx={{ p: 1, bgcolor: 'rgba(var(--mui-palette-success-lightChannel) / .12)' }}
              >
                <Typography variant="caption" color="text.secondary">
                  فقط <b>param1 = code</b> (کد ۶ رقمی) را بچینید. در متن قالب قاصدک، از خود پارامتر
                  استفاده کنید: <span dir="ltr">@padira #%param1%</span>؛ پارامتر دوم لازم نیست و
                  مقدار param1 فقط عدد ۶ رقمی است.
                </Typography>
              </Paper>
            ) : null}

            {preset.kind !== 'loginCode' && preset.kind !== 'walkInWelcome' ? (
              <RHFTextField
                name={messageField}
                label="متن پیامک تکی (بدون OTP)"
                placeholder="مثال: سفارش {order} ثبت شد."
                helperText="متغیرها را با {نام‌داده} بنویسید. اگر متن وارد شود، از پیامک تکی استفاده می‌شود؛ در غیر این صورت قالب قدیمی قاصدک به کار می‌رود."
                multiline
                minRows={3}
                disabled={disabled}
              />
            ) : null}

            <Stack
              spacing={1}
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
            >
              <Typography variant="subtitle2" fontWeight={600}>
                ترتیب پارامترها (param1, param2, ...)
              </Typography>
              <Button
                size="small"
                variant="text"
                startIcon={<AutoAwesomeRounded />}
                onClick={handleApplyRecommended}
                disabled={disabled || !preset.recommendedOrder?.length}
              >
                اعمال ترتیب پیشنهادی
              </Button>
            </Stack>

            <Stack spacing={1.5}>
              {fields.length === 0 ? (
                <Paper
                  variant="outlined"
                  sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}
                >
                  <Typography variant="body2" gutterBottom>
                    هنوز پارامتری چیده نشده است.
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AddRounded />}
                    onClick={() =>
                      handleInsertValue(preset.recommendedOrder?.[0] ?? preset.fields[0]?.key ?? '')
                    }
                    disabled={disabled}
                  >
                    افزودن اولین پارامتر
                  </Button>
                </Paper>
              ) : (
                fields.map((field, index) => {
                  const fieldName = `${variablesName}.${index}.value` as const;
                  return (
                    <Paper key={field.id} variant="outlined" sx={{ p: 1.5 }}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1.5}
                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                      >
                        <Chip label={`param${index + 1}`} color="secondary" variant="outlined" />
                        <Box flexGrow={1} width="100%">
                          <RHFAutocomplete<string, false, false, true>
                            freeSolo
                            name={fieldName}
                            options={availableOptions}
                            disableClearable={false}
                            textFieldProps={{
                              label: 'نام داده',
                              placeholder: 'مثال: total',
                              InputLabelProps: { shrink: true },
                              inputProps: { dir: 'ltr' },
                            }}
                            disabled={disabled}
                          />
                        </Box>
                        <Stack direction="row" spacing={0.5}>
                          <Tooltip title="انتقال به بالا">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => move(index, index - 1)}
                                disabled={disabled || index === 0}
                              >
                                <ArrowUpwardRounded fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title="انتقال به پایین">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => move(index, index + 1)}
                                disabled={disabled || index === fields.length - 1}
                              >
                                <ArrowDownwardRounded fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title="حذف پارامتر">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => remove(index)}
                                disabled={disabled}
                              >
                                <DeleteOutlineRounded fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      </Stack>
                    </Paper>
                  );
                })
              )}
            </Stack>

            <Box>
              <Button
                startIcon={<AddRounded />}
                variant="outlined"
                size="small"
                onClick={() => handleInsertValue()}
                disabled={disabled}
              >
                افزودن پارامتر جدید
              </Button>
            </Box>

            <Stack spacing={1}>
              <Typography variant="caption" color="text.secondary">
                پیش‌نمایش مقداردهی:
              </Typography>
              <Paper variant="outlined" sx={{ p: 1.5 }}>
                {previewPairs.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    paramها پس از افزودن نمایش داده می‌شوند.
                  </Typography>
                ) : (
                  <Stack spacing={1}>
                    {previewPairs.map((pair) => (
                      <Stack key={pair.key} direction="row" spacing={1} alignItems="center">
                        <Chip label={pair.key} size="small" />
                        <Typography variant="body2" sx={{ direction: 'ltr' }}>
                          {pair.value}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                )}
              </Paper>
            </Stack>
          </CardContent>
        </AccordionDetails>
      </Accordion>
    </Card>
  );
}
