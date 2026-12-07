'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  CircularProgress,
  Divider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  ExpandMoreRounded,
  SettingsRounded,
  SmsRounded,
  SmartToyRounded,
} from '@mui/icons-material';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Form, RHFSwitch } from '@/components/hook-form';
import type {
  SiteConfigDTO,
  SmsTemplateSettingsMap,
  SmsTemplateKind,
  EnvHealthSummary,
  EnvVariableSummary,
} from '@/hooks/admin/site-settings/hooks';
import SmsTemplatesField from './components/sms-templates-field';
import SmartPopupField from './components/smart-popup-field';
import { SMS_TEMPLATE_KINDS } from './sms-template-presets';
import EnvironmentVariablesCard from './components/environment-card';
import EnvironmentSecretEditor from './components/environment-secret-editor';
import EssentialConfigFieldset from './components/essential-config-fieldset';
import {
  configFieldsSchema,
  CONFIG_FIELD_DEFAULTS,
  type ConfigFieldValues,
  REQUIRED_CONFIG_FIELD_KEYS,
} from './config-field-presets';
import { useAuth } from '@/auth/auth-context';
import { userHasPermission } from '@/auth/permissions';
import useLocalStorage from '@/hooks/use-localStorage';
import {
  smsTemplateVariableSchema,
  smsTemplateEntrySchema,
  smsTemplatesSchema,
  smartPopupStepSchema,
  smartPopupSchema,
  formSchema,
  SiteConfigFormValues,
  SmsTemplateVariableFormValue,
  SmsTemplateEntryFormValue,
  SmsTemplatesFormValue,
  SmartPopupStepFormValue,
  SmartPopupFormValue,
  createEmptySmsTemplates,
  createEmptyConfigFields,
  createEmptySmartPopupStep,
  createEmptySmartPopup,
  EMPTY_VALUES,
  cleanText,
  toSmartPopupFormValues,
  toFormValues,
  buildPayload,
  SiteConfigFormProps,
} from './site-config-form';

import type { useSiteConfigFormController } from './site-config-form.site-config-form-controller';
import { AdminFormErrorSummary, AdminSubmitButton } from '@/components/admin/form-system';

type Model = ReturnType<typeof useSiteConfigFormController>;

export function renderSiteConfigForm(model: Model) {
  const {
    data,
    envSummary,
    envHealth,
    loading,
    error,
    refresh,
    methods,
    user,
    canEdit,
    saving,
    setSaving,
    testingBale,
    setTestingBale,
    settingBaleWebhook,
    setSettingBaleWebhook,
    sendingBaleSummary,
    setSendingBaleSummary,
    hasDataLoadedRef,
    llmURL,
    setLlmURL,
    gtpURL,
    setGptURL,
    initialValues,
    envLookup,
    handleSubmit,
    handleReset,
    handleApplyRecommendedSchedules,
    handleTestBale,
    handleSendBaleSummary,
    handleSetBaleWebhook,
  } = model;
  if (loading && !hasDataLoadedRef.current) {
    return (
      <Card>
        <CardContent>
          <Box display="flex" alignItems="center" justifyContent="center" minHeight={200}>
            <CircularProgress size={28} />
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="outlined">
      <CardHeader
        title="تنظیمات سایت"
        subheader="تنظیمات اصلی را باز کنید؛ بخش‌های پیشرفته به‌صورت جمع‌شده‌اند."
      />
      <Divider />
      <CardContent>
        <Stack spacing={3}>
          {error ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={() => refresh()}>
                  تلاش مجدد
                </Button>
              }
            >
              {error}
            </Alert>
          ) : null}

          {!canEdit ? (
            <Alert severity="info">
              شما تنها مجاز به مشاهده تنظیمات هستید. برای ویرایش با مدیر سیستم هماهنگ شوید.
            </Alert>
          ) : null}

          {envSummary.length ? (
            <>
              <EnvironmentVariablesCard envSummary={envSummary} envHealth={envHealth} />
              <EnvironmentSecretEditor items={envSummary} canEdit={canEdit} onSaved={refresh} />
            </>
          ) : null}

          <Form methods={methods as any} onSubmit={handleSubmit}>
            <AdminFormErrorSummary error={error} />
            <Stack spacing={3}>
              <Accordion defaultExpanded disableGutters variant="outlined">
                <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <SettingsRounded color="primary" fontSize="small" />
                    <Box>
                      <Typography fontWeight={700}>تنظیمات پایه و زمان‌بندی</Typography>
                      <Typography variant="caption" color="text.secondary">
                        راه‌اندازی، سرویس‌های هوش مصنوعی و زمان‌بندی‌ها
                      </Typography>
                    </Box>
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  <Stack spacing={2}>
                    <RHFSwitch
                      name="isOnboardingComplete"
                      label="فرآیند راه‌اندازی کامل شده است"
                      slotProps={{ wrapper: { display: 'flex', alignItems: 'center' } }}
                      disabled={saving || !canEdit}
                    />
                    <TextField
                      size="small"
                      label="نشانی اتصال DeepSeek"
                      onChange={(e) => setLlmURL(e.target.value)}
                      value={llmURL}
                    />
                    <TextField
                      size="small"
                      label="نشانی اتصال GPT تصویر"
                      onChange={(e) => setGptURL(e.target.value)}
                      value={gtpURL}
                    />
                    <EssentialConfigFieldset disabled={saving || !canEdit} envLookup={envLookup} />
                    <Box>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={saving || !canEdit}
                        onClick={handleApplyRecommendedSchedules}
                      >
                        اعمال زمان‌بندی پیشنهادی
                      </Button>
                    </Box>
                  </Stack>
                </AccordionDetails>
              </Accordion>
              <Accordion disableGutters variant="outlined">
                <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                  <Typography fontWeight={700}>ربات بله و اعلان مدیریتی</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                    <Button
                      variant="outlined"
                      disabled={saving || testingBale || !canEdit}
                      onClick={handleTestBale}
                      startIcon={testingBale ? <CircularProgress size={18} /> : null}
                    >
                      تست ربات بله
                    </Button>
                    <Button
                      variant="outlined"
                      disabled={saving || sendingBaleSummary || !canEdit}
                      onClick={handleSendBaleSummary}
                      startIcon={sendingBaleSummary ? <CircularProgress size={18} /> : null}
                    >
                      ارسال خلاصه فروش امروز
                    </Button>
                    <Button
                      variant="outlined"
                      disabled={saving || settingBaleWebhook || !canEdit}
                      onClick={handleSetBaleWebhook}
                      startIcon={settingBaleWebhook ? <CircularProgress size={18} /> : null}
                    >
                      ثبت وبهوک بله
                    </Button>
                    <Button component={Link} href="/admin/bale" variant="text">
                      پنل کامل ربات بله
                    </Button>
                  </Stack>
                </AccordionDetails>
              </Accordion>
              <Accordion disableGutters variant="outlined">
                <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <SmsRounded color="primary" fontSize="small" />
                    <Box>
                      <Typography fontWeight={700}>پیامک‌ها و متن‌های قابل ویرایش</Typography>
                      <Typography variant="caption" color="text.secondary">
                        فقط پیامک‌هایی را که استفاده می‌کنید باز و فعال کنید
                      </Typography>
                    </Box>
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  <SmsTemplatesField disabled={saving || !canEdit} />
                </AccordionDetails>
              </Accordion>
              <Accordion disableGutters variant="outlined">
                <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <SmartToyRounded color="primary" fontSize="small" />
                    <Typography fontWeight={700}>پاپ‌آپ هوشمند</Typography>
                  </Stack>
                </AccordionSummary>
                <AccordionDetails>
                  <SmartPopupField disabled={saving || !canEdit} />
                </AccordionDetails>
              </Accordion>

              <CardActions sx={{ px: 0 }}>
                <AdminSubmitButton
                  variant="contained"
                  submitting={saving}
                  disabled={!canEdit}
                  startIcon={saving ? <CircularProgress size={18} color="inherit" /> : null}
                >
                  ذخیره تغییرات
                </AdminSubmitButton>
                <Button variant="text" onClick={handleReset} disabled={saving}>
                  بازنشانی
                </Button>
              </CardActions>
            </Stack>
          </Form>
        </Stack>
      </CardContent>
    </Card>
  );
}
