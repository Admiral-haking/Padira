'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { EnvVariableSummary } from '@/hooks/admin/site-settings/hooks';
import { useAuth } from '@/auth/auth-context';
import { userHasPermission } from '@/auth/permissions';
import useLocalStorage from '@/hooks/use-localStorage';
import {
  formSchema,
  EMPTY_VALUES,
  toFormValues,
  buildPayload,
  type SiteConfigFormProps,
} from './site-config-form';
import { RECOMMENDED_SCHEDULE_CONFIG } from './config-field-presets';
import { useAdminUnsavedChangesGuard } from '@/components/admin/form-system';

export function useSiteConfigFormController({
  data,
  envSummary,
  envHealth,
  loading,
  error,
  refresh,
}: SiteConfigFormProps) {
  const methods = useForm<any>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_VALUES,
    mode: 'onBlur',
  });
  const { isDirty } = methods.formState;
  useAdminUnsavedChangesGuard(isDirty);
  const { user } = useAuth();
  const canEdit = userHasPermission(user, 'users:write');
  const [saving, setSaving] = useState(false);
  const [testingBale, setTestingBale] = useState(false);
  const [settingBaleWebhook, setSettingBaleWebhook] = useState(false);
  const [sendingBaleSummary, setSendingBaleSummary] = useState(false);
  const hasDataLoadedRef = useRef(false);

  const [llmURL, setLlmURL] = useLocalStorage('llm', '');
  const [gtpURL, setGptURL] = useLocalStorage('gpt', '');

  const initialValues = useMemo(() => toFormValues(data), [data]);
  const envLookup = useMemo(
    () =>
      envSummary.reduce<Record<string, EnvVariableSummary>>((acc, item) => {
        acc[item.key] = item;
        return acc;
      }, {}),
    [envSummary],
  );

  useEffect(() => {
    if (!loading) {
      methods.reset(initialValues);
      hasDataLoadedRef.current = true;
    }
  }, [initialValues, loading, methods]);

  const handleSubmit = methods.handleSubmit(async (values) => {
    if (!canEdit) {
      toast.warning('شما مجوز ویرایش این بخش را ندارید.');
      return;
    }

    setSaving(true);
    try {
      const response = await axiosRequest('/api/settings/site-config', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload(values)),
      });

      if (!response.ok) {
        const message = (await response.text().catch(() => '')) || response.statusText;
        throw new Error(message || 'خطا در ذخیره پیکربندی');
      }

      toast.success('پیکربندی با موفقیت به‌روزرسانی شد.');
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ذخیره تنظیمات ناموفق بود');
    } finally {
      setSaving(false);
    }
  });

  const handleReset = () => {
    methods.reset(initialValues);
  };

  const handleApplyRecommendedSchedules = () => {
    Object.entries(RECOMMENDED_SCHEDULE_CONFIG).forEach(([key, value]) => {
      methods.setValue(`configFields.${key}`, value, {
        shouldDirty: true,
        shouldTouch: true,
      });
    });
  };

  const handleTestBale = async () => {
    if (!canEdit) {
      toast.warning('شما مجوز ویرایش این بخش را ندارید.');
      return;
    }
    setTestingBale(true);
    try {
      const response = await axiosRequest('/api/admin/bale/test', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        const json = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(json?.error || 'تست ربات بله ناموفق بود');
      }
      toast.success('تست ربات بله با موفقیت ارسال شد.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تست ربات بله ناموفق بود');
    } finally {
      setTestingBale(false);
    }
  };

  const handleSendBaleSummary = async () => {
    if (!canEdit) {
      toast.warning('شما مجوز ویرایش این بخش را ندارید.');
      return;
    }
    setSendingBaleSummary(true);
    try {
      const response = await axiosRequest('/api/admin/bale/summary', {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        const json = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(json?.error || 'ارسال خلاصه فروش ناموفق بود');
      }
      toast.success('خلاصه فروش در بله ارسال شد.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ارسال خلاصه فروش ناموفق بود');
    } finally {
      setSendingBaleSummary(false);
    }
  };

  const handleSetBaleWebhook = async () => {
    if (!canEdit) {
      toast.warning('شما مجوز ویرایش این بخش را ندارید.');
      return;
    }
    setSettingBaleWebhook(true);
    try {
      const response = await axiosRequest('/api/admin/bale/webhook', {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        const json = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(json?.error || 'ثبت وبهوک بله ناموفق بود');
      }
      toast.success('وبهوک بله با موفقیت ثبت شد.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ثبت وبهوک بله ناموفق بود');
    } finally {
      setSettingBaleWebhook(false);
    }
  };

  return {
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
    isDirty,
  };
}
