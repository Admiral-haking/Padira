import { axiosRequest, safeJson } from '@/utils/axios-request';
import type {
  DigikalaImportValidationIssue,
  DigikalaImportValidationResult,
} from '@/services/catalog/digikala-import-validation';

type ValidationResponse =
  | {
      valid: true;
      draft: Record<string, any>;
      repairedCatalogueValues?: string[];
    }
  | {
      valid: false;
      code?: string;
      error?: string;
      issues?: DigikalaImportValidationIssue[];
    };

export async function validateDigikalaImportDraft(
  draft: Record<string, any>,
): Promise<DigikalaImportValidationResult> {
  const response = await axiosRequest('/api/digikala/product-import/validate', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ draft }),
  });
  const payload = await safeJson<ValidationResponse>(response);

  if (response.status === 422 && payload && payload.valid === false) {
    return {
      valid: false,
      issues: payload.issues ?? [{ path: [], message: payload.error ?? 'اعتبارسنجی ناموفق بود.' }],
    };
  }

  if (!response.ok || !payload || payload.valid !== true) {
    throw new Error(
      payload && payload.valid === false
        ? payload.error || 'اعتبارسنجی پیش‌نویس محصول انجام نشد.'
        : 'پاسخ اعتبارسنجی محصول قابل خواندن نیست.',
    );
  }

  return {
    valid: true,
    draft: payload.draft,
    repairedCatalogueValues: payload.repairedCatalogueValues ?? [],
  };
}

export function formatDigikalaImportValidationIssues(
  issues: DigikalaImportValidationIssue[],
): string {
  return issues
    .slice(0, 12)
    .map((issue) => {
      const path = issue.path.length ? issue.path.join('.') : 'product';
      return `${path}: ${issue.message}`;
    })
    .join('\n');
}
