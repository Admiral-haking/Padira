'use client';
import { useVariantsViewController } from './index.variants-view-controller';
import { renderVariantsView } from './index.variants-view-view';

import { useState } from 'react';
import type { VariantResponse } from './type';
import type { Props } from './variants-types';
import { toEnglishDigits } from '@/lib/jalali';

export function parseLocalizedNumber(value: unknown, fallback = 0) {
  const normalized = toEnglishDigits(String(value ?? ''))
    .replace(/[,\s٬،]/g, '')
    .trim();
  if (!normalized) return fallback;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function VariantsView({ onSelect, search }: Props) {
  const model = useVariantsViewController({ onSelect, search });
  const [assistantVariant, setAssistantVariant] = useState<VariantResponse | null>(null);
  return renderVariantsView(model, assistantVariant, setAssistantVariant);
}
