import type { ProviderResponseEvidence } from './provider-response-evidence';

export function buildResponseView(evidence: ProviderResponseEvidence): {
  title: string;
  severity: 'success' | 'warning' | 'error' | 'info';
  lines: string[];
} {
  const classification = evidence.classification;
  const unresolved =
    ['timeout', 'readback_mismatch'].includes(classification) || !evidence.readbackVerified;
  const title = evidence.readbackVerified
    ? 'ایجاد کالا و read-back تأیید شد'
    : unresolved
      ? 'نتیجه read-back قطعی نیست'
      : 'پاسخ پلتفرم دریافت شد';
  const severity = evidence.readbackVerified
    ? 'success'
    : ['authentication', 'authorization', 'validation'].includes(classification)
      ? 'error'
      : unresolved || ['rate_limit', 'upstream'].includes(classification)
        ? 'warning'
        : 'info';

  const lines = [
    `پلتفرم: ${evidence.platform}`,
    `شناسه درخواست: ${evidence.requestId}`,
    `تلاش: ${evidence.attempt}`,
    evidence.httpStatus === undefined ? '' : `HTTP ${evidence.httpStatus}`,
    evidence.providerStatus ? `وضعیت پلتفرم: ${evidence.providerStatus}` : '',
    `دسته: ${classification}`,
    `read-back: ${evidence.readbackVerified ? 'تأیید شد' : 'تأیید نشد'}`,
    `درخواست: ${evidence.requestSummary.text}`,
    `پاسخ: ${evidence.responseSummary.text}`,
    evidence.requestSummary.truncated || evidence.responseSummary.truncated
      ? 'خلاصهٔ درخواست یا پاسخ کوتاه شده است'
      : '',
  ].filter(Boolean);

  return { title, severity, lines };
}
