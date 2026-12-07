'use client';
import { useSiteConfigFormController } from './site-config-form.site-config-form-controller';
import { renderSiteConfigForm } from './site-config-form.site-config-form-view';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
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
import { SMS_TEMPLATE_KINDS, SMS_TEMPLATE_PRESET_MAP } from './sms-template-presets';
import EnvironmentVariablesCard from './components/environment-card';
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

export const smsTemplateVariableSchema = z.object({
  value: z.string().trim(),
});

export const smsTemplateEntrySchema = z.object({
  template: z.string().trim().optional(),
  message: z.string().trim().max(1000).optional(),
  variables: z.array(smsTemplateVariableSchema).max(10),
});

export const smsTemplatesSchema = z.object(
  Object.fromEntries(SMS_TEMPLATE_KINDS.map((kind) => [kind, smsTemplateEntrySchema])) as Record<
    SmsTemplateKind,
    typeof smsTemplateEntrySchema
  >,
);

export const smartPopupStepSchema = z.object({
  title: z.string().trim().optional().default(''),
  body: z.string().trim().optional().default(''),
  imageUrl: z.string().trim().optional().default(''),
  imageMediaId: z.string().trim().optional().default(''),
  actionLabel: z.string().trim().optional().default(''),
  actionHref: z.string().trim().optional().default(''),
  aiTextPrompt: z.string().trim().optional().default(''),
  aiImagePrompt: z.string().trim().optional().default(''),
});

export const smartPopupSchema = z.object({
  enabled: z.boolean(),
  version: z.string().trim().default('1'),
  showOnce: z.boolean(),
  delayMs: z.coerce.number().nonnegative(),
  pagesText: z.string().optional().default(''),
  steps: z.array(smartPopupStepSchema).min(1),
});

export const formSchema = z.object({
  isOnboardingComplete: z.boolean(),
  configFields: configFieldsSchema,
  smsTemplates: smsTemplatesSchema,
  smartPopup: smartPopupSchema,
});

export type SiteConfigFormValues = z.infer<typeof formSchema>;

export type SmsTemplateVariableFormValue = z.infer<typeof smsTemplateVariableSchema>;
export type SmsTemplateEntryFormValue = z.infer<typeof smsTemplateEntrySchema>;
export type SmsTemplatesFormValue = Record<SmsTemplateKind, SmsTemplateEntryFormValue>;
export type SmartPopupStepFormValue = z.infer<typeof smartPopupStepSchema>;
export type SmartPopupFormValue = z.infer<typeof smartPopupSchema>;

export function createEmptySmsTemplates(): SmsTemplatesFormValue {
  return SMS_TEMPLATE_KINDS.reduce((acc, kind) => {
    acc[kind] = { template: '', message: '', variables: [] };
    return acc;
  }, {} as SmsTemplatesFormValue);
}

export function createEmptyConfigFields(): ConfigFieldValues {
  return { ...CONFIG_FIELD_DEFAULTS };
}

export function createEmptySmartPopupStep(): SmartPopupStepFormValue {
  return {
    title: '',
    body: '',
    imageUrl: '',
    imageMediaId: '',
    actionLabel: '',
    actionHref: '',
    aiTextPrompt: '',
    aiImagePrompt: '',
  };
}

export function createEmptySmartPopup(): SmartPopupFormValue {
  return {
    enabled: false,
    version: '1',
    showOnce: true,
    delayMs: 1200,
    pagesText: '',
    steps: [createEmptySmartPopupStep()],
  };
}

export const EMPTY_VALUES: SiteConfigFormValues = {
  isOnboardingComplete: false,
  configFields: createEmptyConfigFields(),
  smsTemplates: createEmptySmsTemplates(),
  smartPopup: createEmptySmartPopup(),
};

export function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function toSmartPopupFormValues(data: SiteConfigDTO | null): SmartPopupFormValue {
  const popup = data?.smartPopup;
  const steps = (popup?.steps ?? [])
    .map((step) => ({
      title: cleanText(step.title),
      body: cleanText(step.body),
      imageUrl: cleanText(step.imageUrl),
      imageMediaId: cleanText(step.imageMediaId),
      actionLabel: cleanText(step.actionLabel),
      actionHref: cleanText(step.actionHref),
      aiTextPrompt: cleanText(step.aiTextPrompt),
      aiImagePrompt: cleanText(step.aiImagePrompt),
    }))
    .filter((step) => Object.values(step).some((value) => value.length > 0));

  return {
    enabled: Boolean(popup?.enabled),
    version: cleanText(popup?.version) || '1',
    showOnce: popup?.showOnce !== false,
    delayMs: Number.isFinite(Number(popup?.delayMs)) ? Number(popup?.delayMs) : 1200,
    pagesText: (popup?.pages ?? [])
      .map((page) => cleanText(page))
      .filter(Boolean)
      .join(', '),
    steps: steps.length ? steps : [createEmptySmartPopupStep()],
  };
}

export function toFormValues(data: SiteConfigDTO | null): SiteConfigFormValues {
  if (!data) {
    return {
      ...EMPTY_VALUES,
      smsTemplates: createEmptySmsTemplates(),
      configFields: createEmptyConfigFields(),
      smartPopup: createEmptySmartPopup(),
    };
  }

  const configFields: any = createEmptyConfigFields();
  (Object.keys(configFields) as Array<keyof ConfigFieldValues>).forEach((key) => {
    const current = configFields[key];
    const rawValue = data.values?.[key];
    if (typeof current === 'boolean') {
      configFields[key] = typeof rawValue === 'boolean' ? rawValue : rawValue === 'true';
      return;
    }

    if (typeof rawValue === 'string') {
      configFields[key] = rawValue;
    } else if (typeof rawValue === 'number') {
      configFields[key] = String(rawValue);
    } else if (typeof rawValue === 'boolean') {
      configFields[key] = rawValue ? 'true' : '';
    }
  });

  const smsTemplates = createEmptySmsTemplates();
  SMS_TEMPLATE_KINDS.forEach((kind) => {
    const entry = data.smsTemplates?.[kind];
    if (!entry) {
      return;
    }
    smsTemplates[kind] = {
      template: entry.template ?? '',
      message: entry.message ?? '',
      variables: (entry.variables ?? [])
        .filter((item): item is string => typeof item === 'string')
        .map((value) => ({ value })),
    };
  });

  return {
    isOnboardingComplete: Boolean(data.isOnboardingComplete),
    configFields,
    smsTemplates,
    smartPopup: toSmartPopupFormValues(data),
  };
}

export function buildPayload(values: SiteConfigFormValues) {
  const payload: Record<string, unknown> = {
    isOnboardingComplete: values.isOnboardingComplete,
  };

  payload.requiredKeys = REQUIRED_CONFIG_FIELD_KEYS;

  const configValues: Record<string, unknown> = { ...values.configFields };
  const threshold = Number(values.configFields.lowStockThreshold);
  if (!Number.isNaN(threshold)) {
    configValues.lowStockThreshold = threshold;
  }
  payload.values = configValues;

  const smsTemplates: SmsTemplateSettingsMap = {};
  SMS_TEMPLATE_KINDS.forEach((kind) => {
    const entry = values.smsTemplates?.[kind];
    const variables = (entry?.variables ?? [])
      .map((item) => item.value?.trim())
      .filter((item): item is string => Boolean(item && item.length > 0));
    const templateName =
      entry?.template?.trim() ||
      (variables.length ? SMS_TEMPLATE_PRESET_MAP[kind]?.recommendedTemplate : '');
    const message = entry?.message?.trim();
    if (!templateName && !message) {
      return;
    }

    smsTemplates[kind] = {
      template: templateName,
      variables,
      ...(message ? { message } : {}),
    };
  });

  payload.smsTemplates = smsTemplates;
  payload.smartPopup = {
    enabled: Boolean(values.smartPopup.enabled),
    version: cleanText(values.smartPopup.version) || '1',
    showOnce: values.smartPopup.showOnce !== false,
    delayMs: Math.max(0, Number(values.smartPopup.delayMs) || 0),
    pages: (values.smartPopup.pagesText ?? '')
      .split(/[\n,،]+/)
      .map((page) => cleanText(page))
      .filter(Boolean),
    steps: (values.smartPopup.steps ?? [])
      .map((step) => ({
        title: cleanText(step.title),
        body: cleanText(step.body),
        imageUrl: cleanText(step.imageUrl),
        imageMediaId: cleanText(step.imageMediaId),
        actionLabel: cleanText(step.actionLabel),
        actionHref: cleanText(step.actionHref),
        aiTextPrompt: cleanText(step.aiTextPrompt),
        aiImagePrompt: cleanText(step.aiImagePrompt),
      }))
      .filter((step) => Object.values(step).some((value) => value.length > 0)),
  };

  return payload;
}

export interface SiteConfigFormProps {
  data: SiteConfigDTO | null;
  envSummary: EnvVariableSummary[];
  envHealth?: EnvHealthSummary | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void> | void;
}

export default function SiteConfigForm({
  data,
  envSummary,
  envHealth,
  loading,
  error,
  refresh,
}: SiteConfigFormProps) {
  const model = useSiteConfigFormController({
    data,
    envSummary,
    envHealth,
    loading,
    error,
    refresh,
  });
  return renderSiteConfigForm(model);
}
