'use client';

import { useSmartPopupFieldController } from './smart-popup-field.smart-popup-field-controller';
import { renderSmartPopupField } from './smart-popup-field.smart-popup-field-view';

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
