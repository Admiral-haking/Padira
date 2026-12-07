'use client';
import {
  AddRounded,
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

export function useTemplateCardController({ preset, disabled }: TemplateCardProps) {
  const { control, setValue } = useFormContext<SiteConfigFormValues>();
  const namePrefix = `smsTemplates.${preset.kind}` as const;
  const variablesName = `${namePrefix}.variables` as const;
  const templateField = `${namePrefix}.template` as const;
  const messageField = `${namePrefix}.message` as const;
  const Icon = TEMPLATE_ICON_MAP[preset.kind] ?? InfoOutlined;

  const templateValue = useWatch({
    control,
    name: templateField,
  }) as string | undefined;

  const currentVariables = useWatch({
    control,
    name: variablesName,
  }) as SmsTemplateVariableFormValue[] | undefined;

  const { fields, append, remove, move } = useFieldArray({
    control,
    name: variablesName,
  });

  const messageValue = useWatch({ control, name: messageField }) as string | undefined;
  const isActive = Boolean(templateValue?.trim() || messageValue?.trim());

  const availableOptions = preset.fields.map((field) => field.key);

  const handleInsertValue = (value?: string) => {
    if (typeof value === 'string') {
      const emptyIndex = (currentVariables ?? []).findIndex((item) => !(item?.value ?? '').trim());
      if (emptyIndex >= 0) {
        setValue(`${variablesName}.${emptyIndex}.value`, value, {
          shouldDirty: true,
          shouldTouch: true,
        });
        return;
      }
    }
    append({ value: value ?? '' }, { shouldFocus: true });
  };

  const handleApplyRecommended = () => {
    if (!preset.recommendedOrder?.length) {
      return;
    }
    if (preset.recommendedTemplate && !templateValue?.trim()) {
      setValue(templateField, preset.recommendedTemplate, {
        shouldDirty: true,
        shouldTouch: true,
      });
    }
    if (preset.recommendedMessage && !messageValue?.trim()) {
      setValue(messageField, preset.recommendedMessage, { shouldDirty: true, shouldTouch: true });
    }
    setValue(
      variablesName,
      preset.recommendedOrder.map((value) => ({ value })),
      { shouldDirty: true, shouldTouch: true },
    );
  };

  const previewPairs = (currentVariables ?? []).map((item, index) => ({
    key: `param${index + 1}`,
    value: item?.value?.trim() || '—',
  }));

  return {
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
  };
}
