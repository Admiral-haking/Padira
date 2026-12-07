export function formatTransferObservedValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return 'دریافت نشد';
  if (typeof value === 'boolean') return value ? 'فعال' : 'غیرفعال';
  return String(value);
}

export function formatDigikalaTransferDiagnostic(input: {
  message?: string;
  error?: string;
  code?: string;
  status?: number;
  readbackVerified?: boolean;
}): string {
  const status = Number(input.status);
  const parts = [input.message || input.error || 'خطای نامشخص'];
  if (input.code) parts.push(`دسته: ${input.code}`);
  if (input.readbackVerified === false && (!Number.isFinite(status) || status < 400)) {
    parts.push('نتیجه read-back قطعی نیست');
  }
  if (Number.isFinite(status) && status >= 400) parts.push(`HTTP ${status}`);
  return parts.join(' · ');
}
