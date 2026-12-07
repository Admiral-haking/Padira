import type { AnswerKey, QuestionItem } from './questions-spec-types';

export function formatDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function getAnswerState(q: QuestionItem): AnswerKey {
  if (!q.answer) return null;
  const k = q.answer.status?.key;
  if (k === 'confirmed') return 'confirmed';
  if (k === 'rejected') return 'rejected';
  return 'pending';
}

export const ANSWER_STATUS: Record<
  string,
  { label: string; color: 'success' | 'warning' | 'error' | 'default' }
> = {
  confirmed: { label: 'تایید شده', color: 'success' },
  pending: { label: 'در حال بررسی', color: 'warning' },
  rejected: { label: 'رد شده', color: 'error' },
};
