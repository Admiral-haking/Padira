import { dgkOpenApiRequest } from '@/services/digikala/open-api';
import { normalizeDigikalaCreationRules } from '@/services/digikala/creation-contract';
import { createDigikalaTransferOperation } from '@/services/digikala/transfer-operation';
import type {
  DigikalaTransferPreflight,
  DigikalaTransferOperationVariant,
} from '@/services/digikala/transfer-operation-contract';
import { resolveDigikalaTransferSiteBaseUrl } from '@/services/digikala/transfer-job-payload';
import { isPadiraSystemDisabled, padiraDisabledSystemMessage } from '@/config/padira';

function pickData(response: unknown): Record<string, any> {
  const value = response as any;
  const data = value?.data?.data ?? value?.data ?? value;
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

function extractErrorMessage(error: unknown): string {
  const value = error as any;
  const data = value?.data;
  const direct = data?.message ?? data?.detail ?? value?.message;
  return typeof direct === 'string' && direct.trim()
    ? direct.trim().slice(0, 500)
    : 'قوانین مقصد از دیجی‌کالا خوانده نشد.';
}

export async function loadCodexDigikalaTransferPreflight(input: {
  targetVendorId: string;
  productId: string;
}): Promise<DigikalaTransferPreflight> {
  if (isPadiraSystemDisabled('digikala')) {
    throw new Error(padiraDisabledSystemMessage('digikala'));
  }
  const checkedAt = new Date().toISOString();
  const beSeller = pickData(
    await dgkOpenApiRequest({
      vendorId: input.targetVendorId,
      method: 'GET',
      path: ['product-creation', 'be-seller', input.productId],
    }),
  );
  const canSell = beSeller?.commission?.canSell === true;
  let rules: ReturnType<typeof normalizeDigikalaCreationRules> | undefined;
  let warning: string | undefined;
  try {
    const config = pickData(
      await dgkOpenApiRequest({
        vendorId: input.targetVendorId,
        method: 'GET',
        path: ['variants', 'creation', input.productId],
      }),
    );
    rules = normalizeDigikalaCreationRules(config);
    if (rules.sizeGuide.required && !rules.sizeGuide.fields.length) {
      warning = 'راهنمای سایز مقصد اجباری است اما فهرست فیلدهای آن دریافت نشد.';
    }
  } catch (error) {
    warning = extractErrorMessage(error);
  }

  return {
    checkedAt,
    canSell,
    variantTheme: rules?.variantTheme ?? 'no_color_no_size',
    themes: rules?.themes ?? [],
    sizeGuide: {
      required: rules?.sizeGuide.required === true,
      fields: rules?.sizeGuide.fields ?? [],
    },
    ...(warning ? { warning } : {}),
  };
}

export function resolveCodexTransferSiteBaseUrl(): string {
  const configured = String(
    process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || '',
  ).trim();
  return resolveDigikalaTransferSiteBaseUrl(configured, configured);
}

export async function submitCodexDigikalaTransfer(input: {
  sourceVendorId: string;
  destinationVendorId: string;
  productId: string;
  variants: DigikalaTransferOperationVariant[];
  packageDimensions?: Record<string, unknown>;
}) {
  if (isPadiraSystemDisabled('digikala')) {
    return {
      status: 'blocked' as const,
      code: 'INTEGRATION_DISABLED',
      message: padiraDisabledSystemMessage('digikala'),
    };
  }
  const siteBaseUrl = resolveCodexTransferSiteBaseUrl();
  if (!siteBaseUrl) {
    return {
      status: 'blocked' as const,
      code: 'TRANSFER_SITE_URL_MISSING',
      message: 'آدرس canonical سایت برای callback انتقال تنظیم نشده است.',
    };
  }

  const preflight = await loadCodexDigikalaTransferPreflight({
    targetVendorId: input.destinationVendorId,
    productId: input.productId,
  });
  if (!preflight.canSell) {
    return {
      status: 'blocked' as const,
      code: 'TRANSFER_DESTINATION_NOT_ELIGIBLE',
      message: 'فروشندهٔ مقصد طبق پاسخ فعلی دیجی‌کالا مجاز به فروش این کالا نیست.',
      preflight,
    };
  }

  const operation = await createDigikalaTransferOperation({
    siteBaseUrl,
    sourceVendorId: input.sourceVendorId,
    targetVendorId: input.destinationVendorId,
    productId: input.productId,
    variants: input.variants,
    packageDimensions: input.packageDimensions,
    preflight,
    priority: 0,
    requestedBy: 'codex-mcp',
  });
  return {
    status:
      operation.status === 'blocked' || operation.status === 'needs_input'
        ? 'blocked'
        : 'submitted',
    operation,
    preflight,
  };
}
