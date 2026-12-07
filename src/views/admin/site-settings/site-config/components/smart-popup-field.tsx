'use client';
import { useSmartPopupFieldController } from './smart-popup-field.smart-popup-field-controller';
import { renderSmartPopupField } from './smart-popup-field.smart-popup-field-view';

import { useState } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { Alert, Box, Button, Divider, Stack, TextField, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import { toast } from 'sonner';
import { RHFSwitch, RHFTextField } from '@/components/hook-form';

export type SmartPopupFieldProps = {
  disabled?: boolean;
};

export function createEmptyStep() {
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

export function readAiJson(payload: any) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') return null;
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

export default function SmartPopupField({ disabled }: SmartPopupFieldProps) {
  const model = useSmartPopupFieldController({ disabled });
  return renderSmartPopupField(model);
}
