'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { useState } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { Alert, Box, Button, Divider, Stack, TextField, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import { toast } from 'sonner';
import { RHFSwitch, RHFTextField } from '@/components/hook-form';
import { SmartPopupFieldProps, createEmptyStep, readAiJson } from './smart-popup-field';

/**
 * Standing contract for popup copy. Kept out of the per-request message so it
 * stays a stable prefix, and so the admin's free-text instruction can be layered
 * on top of it rather than replacing it.
 */
const POPUP_COPY_SYSTEM_PROMPT = [
  'تو کپی‌رایتر فارسی یک فروشگاه اینترنتی هستی و متن پاپ‌آپ می‌نویسی.',
  'فقط یک شیء JSON معتبر برگردان: {"title": string, "body": string, "actionLabel": string}.',
  'title حداکثر ۴۵ کاراکتر، گیرا و مشخص — نه کلی و نه کلیک‌بیت.',
  'body حداکثر ۱۲۰ کاراکتر و یک تا دو جمله؛ یک مزیت روشن بگو، نه توصیف طولانی.',
  'actionLabel حداکثر ۲۰ کاراکتر و فعل‌محور («ثبت‌نام می‌کنم»، «مشاهده تخفیف‌ها»).',
  'هر سه کلید را همیشه پر کن؛ هیچ‌کدام را خالی نگذار.',
  'ادعای نادرست، درصد تخفیف و مهلت زمانی از خودت نساز؛ فقط چیزی را بنویس که ادمین داده است.',
  'از کلیشه‌هایی مثل «فرصت بی‌نظیر» و «همین حالا کلیک کنید» پرهیز کن. بدون ایموجی و بدون HTML.',
].join('\n');

export function useSmartPopupFieldController({ disabled }: SmartPopupFieldProps) {
  const { control, register, getValues, setValue } = useFormContext();
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'smartPopup.steps',
  });
  const [aiTextIndex, setAiTextIndex] = useState<number | null>(null);
  const [aiImageIndex, setAiImageIndex] = useState<number | null>(null);

  async function improveStepText(index: number) {
    const step = getValues(`smartPopup.steps.${index}`);
    // The admin's own instruction is an ADDITION to the contract, not a
    // replacement for it: when it used to become the whole prompt, the model had
    // no idea which keys to return and the three fields were left unfilled.
    const instruction = String(step?.aiTextPrompt ?? '').trim();
    const prompt = [
      `عنوان فعلی: ${step?.title || '—'}`,
      `متن فعلی: ${step?.body || '—'}`,
      `برچسب دکمه فعلی: ${step?.actionLabel || '—'}`,
      instruction ? `خواسته‌ی ادمین: ${instruction}` : '',
      'حالا نسخه‌ی بهتر را بساز.',
    ]
      .filter(Boolean)
      .join('\n');

    setAiTextIndex(index);
    try {
      const response = await axiosRequest('/api/ai/extract', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // Tags this call as part of the admin assistant group so the server
          // applies that group's provider/off switch.
          assistantFeature: 'popup-copy',
          messages: [
            { role: 'system', content: POPUP_COPY_SYSTEM_PROMPT },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
          // Three short strings; anything longer will not fit a popup anyway.
          max_tokens: 400,
          response_format: { type: 'json_object' },
        }),
      });
      const payload = await safeJson<Record<string, unknown>>(response);
      if (!response.ok) throw new Error(payload.error || `AI request failed (${response.status})`);
      const json = readAiJson(payload);
      if (!json) throw new Error('AI response was not JSON');
      if (typeof json.title === 'string')
        setValue(`smartPopup.steps.${index}.title`, json.title, { shouldDirty: true });
      if (typeof json.body === 'string')
        setValue(`smartPopup.steps.${index}.body`, json.body, { shouldDirty: true });
      if (typeof json.actionLabel === 'string')
        setValue(`smartPopup.steps.${index}.actionLabel`, json.actionLabel, { shouldDirty: true });
      toast.success('متن پاپ‌آپ با هوش مصنوعی آماده شد.');
    } catch {
      toast.error('تولید متن هوشمند انجام نشد.');
    } finally {
      setAiTextIndex(null);
    }
  }

  async function generateStepImage(index: number) {
    const step = getValues(`smartPopup.steps.${index}`);
    const prompt = String(step?.aiImagePrompt ?? '').trim();
    if (!prompt) {
      toast.error('برای تولید تصویر، پرامپت تصویر را وارد کنید.');
      return;
    }

    setAiImageIndex(index);
    try {
      const response = await axiosRequest('/api/ai/popup-image', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const json = await safeJson<Record<string, unknown>>(response);
      if (!response.ok) throw new Error(json.error || `AI request failed (${response.status})`);
      if (typeof json.imageUrl === 'string')
        setValue(`smartPopup.steps.${index}.imageUrl`, json.imageUrl, { shouldDirty: true });
      const media = json.media as { id?: unknown } | undefined;
      if (typeof media?.id === 'string')
        setValue(`smartPopup.steps.${index}.imageMediaId`, media.id, { shouldDirty: true });
      toast.success('تصویر پاپ‌آپ تولید و ذخیره شد.');
    } catch {
      toast.error('تولید تصویر هوشمند انجام نشد.');
    } finally {
      setAiImageIndex(null);
    }
  }

  return {
    disabled,
    control,
    register,
    getValues,
    setValue,
    fields,
    append,
    remove,
    aiTextIndex,
    setAiTextIndex,
    aiImageIndex,
    setAiImageIndex,
    improveStepText,
    generateStepImage,
  };
}
