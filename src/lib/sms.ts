import { axiosRequest } from '@/utils/axios-request';
import { loadSiteConfig, loadSiteInfo } from '@/lib/cache';
import { logErrorLater } from '@/observability/error-log';
import { resolveSiteBaseUrl } from '@/seo/utils/url';
import { normalizeIranMobile } from '@/utils/iran-mobile';
import { isPadiraSystemDisabled } from '@/config/padira';

export interface SmsTemplateBinding {
  template?: string;
  variables: string[];
  /** Plain modular message; used for transactional messages instead of OTP. */
  message?: string;
}

type SmsTemplateKind =
  | 'loginCode'
  | 'orderConfirmation'
  | 'paymentReceipt'
  | 'orderProcessing'
  | 'shipmentTracking'
  | 'courierSnapp'
  | 'courierMotor'
  | 'orderCompleted'
  | 'reviewRequest'
  | 'stockNotification'
  | 'walkInWelcome';

const DEFAULT_LOGIN_TEMPLATE: SmsTemplateBinding = {
  template: 'Otp',
  variables: ['code'],
};

const GHASEDAK_OTP_ENDPOINT =
  'https://gateway.ghasedak.me/rest/api/v1/WebService/SendOtpWithParams';
const GHASEDAK_SINGLE_SMS_ENDPOINT =
  'https://gateway.ghasedak.me/rest/api/v1/WebService/SendSingleSMS';
const GHASEDAK_BULK_SMS_ENDPOINT = 'https://gateway.ghasedak.me/rest/api/v1/WebService/SendBulkSMS';
/**
 * Recipients per bulk request. The provider takes a list, but one enormous
 * request is all-or-nothing: a single malformed number would fail the whole
 * campaign. Chunking keeps a failure contained to its own batch and lets the
 * caller report partial success honestly.
 */
const BULK_SMS_CHUNK_SIZE = 100;
const DEFAULT_WALK_IN_MESSAGE =
  '{brand} | شماره همراه {phone} با موفقیت ثبت شد. برای اطلاع از پیشنهادها همراه شما هستیم.';

/** Hard-fail only when an actual send is attempted; read-only code paths can stay bootable. */
function getApiKey(): string {
  // Use a runtime lookup rather than a statically named access. Next.js can
  // inline static env references into a server bundle during build; that is
  // unsafe for rotated provider credentials and caused a stale key to survive
  // an otherwise correct runtime env update.
  const key = process.env['GHASEDAK_API_KEY'];
  if (!key) {
    throw new Error('GHASEDAK_API_KEY env variable is not configured');
  }
  return key;
}

function getLineNumber(): string {
  return process.env.GHASEDAK_LINE_NUMBER?.trim() || '';
}

/** Ghasedak expects a single template name plus positional `paramN` fields per recipient batch. */
function buildPayload(template: string, receptor: string, params: Record<string, string>) {
  return {
    receptors: [
      {
        mobile: receptor,
      },
    ],
    templateName: template,
    isVoice: false,
    ...params,
  };
}

/** Replaces every `{variable}` token, leaving no unresolved placeholders behind. */
export function renderSmsMessage(template: string, data: Record<string, unknown>): string {
  return template
    .replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g, (_token, key: string) => {
      const value = data[key];
      return value === undefined || value === null ? '' : String(value).trim();
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function maskMobile(value: string): string {
  return value.replace(/^(\d{4})\d+(\d{2})$/, '$1*****$2');
}

function normalizeSmsParamValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/\s+/g, '‌')
    .replace(/[_.,،;؛|/\\\-:؟?&=]+/g, '')
    .trim();
}

function getPayloadMobile(payload: Record<string, unknown>): string {
  const direct = payload.receptor;
  if (typeof direct === 'string') return direct;
  const receptors = Array.isArray(payload.receptors) ? payload.receptors : [];
  const first = receptors[0];
  if (typeof first === 'string') return first;
  if (!first || typeof first !== 'object') return '';
  const mobile = (first as { mobile?: unknown }).mobile;
  return typeof mobile === 'string' ? mobile : '';
}

function getPayloadMobiles(payload: Record<string, unknown>): string[] {
  if (typeof payload.receptor === 'string') return [payload.receptor];
  const receptors = Array.isArray(payload.receptors) ? payload.receptors : [];
  return receptors
    .map((recipient) => {
      if (typeof recipient === 'string') return recipient;
      if (!recipient || typeof recipient !== 'object') return '';
      const mobile = (recipient as { mobile?: unknown }).mobile;
      return typeof mobile === 'string' ? mobile : '';
    })
    .filter(Boolean);
}

/** Ghasedak's documented API examples use Iranian local numbers (`09...`). */
function normalizeGhasedakPayload(payload: Record<string, unknown>): Record<string, unknown> {
  const normalized = { ...payload };
  if (typeof normalized.receptor === 'string') {
    normalized.receptor = normalizeIranMobile(normalized.receptor) ?? normalized.receptor.trim();
  }
  if (Array.isArray(normalized.receptors)) {
    normalized.receptors = normalized.receptors.map((recipient) => {
      if (typeof recipient === 'string') {
        return normalizeIranMobile(recipient) ?? recipient.trim();
      }
      if (!recipient || typeof recipient !== 'object') return recipient;
      const item = { ...(recipient as Record<string, unknown>) };
      if (typeof item.mobile === 'string') {
        item.mobile = normalizeIranMobile(item.mobile) ?? item.mobile.trim();
      }
      return item;
    });
  }
  return normalized;
}

function getSmsOtpOrigin(): string {
  const baseUrl = resolveSiteBaseUrl();
  if (baseUrl?.host) return baseUrl.host;
  return '';
}

function getProviderMessage(body: string): string {
  const trimmed = body.trim();
  if (!trimmed) return '';
  try {
    const parsed = JSON.parse(trimmed) as { message?: unknown; statusCode?: unknown };
    const message = typeof parsed.message === 'string' ? parsed.message.trim() : '';
    const statusCode =
      typeof parsed.statusCode === 'number' || typeof parsed.statusCode === 'string'
        ? `providerStatus=${parsed.statusCode}`
        : '';
    return [message, statusCode].filter(Boolean).join(' ');
  } catch {
    return trimmed;
  }
}

/** Ghasedak can return HTTP 2xx with an application-level rejection. */
async function readProviderResult(
  response: Response,
): Promise<{ accepted: boolean; body: string }> {
  if (typeof response.text !== 'function') return { accepted: response.ok, body: '' };
  const body = (await response.text().catch(() => '')).trim();
  if (!response.ok || !body) return { accepted: false, body };
  try {
    const parsed = JSON.parse(body) as { isSuccess?: unknown };
    return { accepted: typeof parsed.isSuccess === 'boolean' && parsed.isSuccess, body };
  } catch {
    return { accepted: false, body };
  }
}

/** Convert named business variables into the positional placeholders expected by the provider API. */
function mapVariablesToParams(
  binding: SmsTemplateBinding,
  data: Record<string, unknown>,
): Record<string, string> {
  const params: Record<string, string> = {};
  binding.variables.forEach((key, index) => {
    params[`param${index + 1}`] = normalizeSmsParamValue(data[key]);
  });
  return params;
}

/**
 * Best-effort provider call: failures are logged but not thrown so checkout/auth
 * flows do not break solely because SMS delivery is temporarily degraded.
 */
async function postGhasedak(payload: Record<string, unknown>): Promise<boolean> {
  return postGhasedakTo(GHASEDAK_OTP_ENDPOINT, payload);
}

async function postGhasedakTo(
  endpoint: string,
  payload: Record<string, unknown>,
): Promise<boolean> {
  const normalizedPayload = normalizeGhasedakPayload(payload);
  const mobiles = getPayloadMobiles(normalizedPayload);
  if (!mobiles.length || mobiles.some((mobile) => normalizeIranMobile(mobile) === null)) {
    logErrorLater({
      level: 'warning',
      category: 'system',
      source: 'sms.ghasedak.invalid-receptor',
      message: 'ارسال پیامک انجام نشد: شماره گیرنده معتبر نیست.',
      metadata: {
        provider: 'ghasedak',
        endpoint,
        receptor: maskMobile(getPayloadMobile(normalizedPayload)),
      },
    });
    return false;
  }
  try {
    const response = await axiosRequest(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'cache-control': 'no-cache',
        ApiKey: getApiKey(),
      },
      body: JSON.stringify(normalizedPayload),
    });

    const providerResult = await readProviderResult(response);
    if (!providerResult.accepted) {
      const message = providerResult.body;
      const details = getProviderMessage(message) || response.statusText || 'Unknown error';
      const templateName = String(normalizedPayload.templateName ?? '');
      const receptor = maskMobile(getPayloadMobile(normalizedPayload));
      console.log(
        `Ghasedak send failed template=${templateName || '-'} receptor=${receptor || '-'} HTTP ${response.status}: ${details}`,
      );
      logErrorLater({
        level: 'error',
        category: 'system',
        source: 'sms.ghasedak',
        message: `Ghasedak send failed: ${details}`,
        statusCode: response.status,
        metadata: {
          provider: 'ghasedak',
          templateName,
          receptor,
          details,
        },
      });
      return false;
    }
    return true;
  } catch (error) {
    console.error('Ghasedak send failed', error);
    logErrorLater({
      level: 'error',
      category: 'system',
      source: 'sms.ghasedak',
      message: 'Ghasedak send failed',
      error,
      metadata: {
        provider: 'ghasedak',
        templateName: normalizedPayload.templateName,
        receptor: maskMobile(getPayloadMobile(normalizedPayload)),
      },
    });
    return false;
  }
}

/**
 * The kiosk acknowledgement text, as configured by the shop.
 *
 * This used to be the hard-coded `DEFAULT_WALK_IN_MESSAGE` with no way to change
 * it — counter staff could not adjust a single word without a deploy. The
 * constant is now only the fallback for a shop that has not written its own.
 *
 * `{phone}` is replaced everywhere it appears; the previous `.replace()` swapped
 * only the FIRST occurrence, so a message naming the number twice shipped a
 * literal `{phone}` the second time.
 */
export async function buildWalkInMessage(phone: string): Promise<string> {
  const [config, siteInfo] = await Promise.all([
    loadSiteConfig(),
    loadSiteInfo().catch(() => null),
  ]);
  const configured = typeof config?.walkInMessage === 'string' ? config.walkInMessage.trim() : '';
  const template = configured || DEFAULT_WALK_IN_MESSAGE;
  const brand = siteInfo?.appName?.trim() || process.env.NEXT_PUBLIC_SITE_NAME?.trim() || 'پادیرا';
  return template.split('{phone}').join(phone).split('{brand}').join(brand);
}

/** Pull the per-message template binding from site settings so admins can retarget templates safely. */
async function resolveTemplate(kind: SmsTemplateKind): Promise<SmsTemplateBinding | null> {
  const config = await loadSiteConfig();
  const binding = config?.smsTemplates?.[kind];
  if (!binding?.template && !binding?.message?.trim()) {
    return null;
  }
  return {
    template: binding.template ?? undefined,
    variables: binding.variables ?? [],
    message: binding.message ? binding.message.trim() || undefined : undefined,
  } satisfies SmsTemplateBinding;
}

/** Low-level sender used by all SMS entry points after template resolution/normalisation. */
export async function sendTemplateSms(
  binding: SmsTemplateBinding,
  receptor: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  if (!binding?.template) {
    throw new Error('SMS template is not configured');
  }
  const params = mapVariablesToParams(binding, data);
  const payload = buildPayload(binding.template, receptor, params);
  return postGhasedak(payload);
}

async function sendSingleSms(
  receptor: string,
  message: string,
  clientReferenceId?: string,
): Promise<boolean> {
  const lineNumber = getLineNumber();
  return postGhasedakTo(GHASEDAK_SINGLE_SMS_ENDPOINT, {
    ...(lineNumber ? { lineNumber } : {}),
    receptor,
    message,
    ...(clientReferenceId ? { clientReferenceId } : {}),
    udh: false,
  });
}

/**
 * Transactional messages prefer a concise plain SMS. OTP/template delivery is
 * retained as a backwards-compatible fallback for existing configurations.
 */
async function sendTransactionalSms(
  kind: Exclude<SmsTemplateKind, 'loginCode' | 'walkInWelcome'>,
  receptor: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  const binding = await resolveTemplate(kind);
  if (!binding) return false;
  // Brand is always supplied by the server, so editable texts can safely use
  // `{brand}` without every caller having to remember it.
  const siteInfo = await loadSiteInfo().catch(() => null);
  const enrichedData = {
    ...data,
    brand: siteInfo?.appName?.trim() || process.env.NEXT_PUBLIC_SITE_NAME?.trim() || 'پادیرا',
  };
  if (binding.message) {
    const message = renderSmsMessage(binding.message, enrichedData);
    if (!message) return false;
    return sendSingleSms(
      receptor,
      message,
      `${kind}-${String(data.order ?? data.orderNumber ?? '')}`,
    );
  }
  if (!binding.template) return false;
  return sendTemplateSms(binding, receptor, enrichedData);
}

/**
 * Login code delivery always has a working fallback template so authentication
 * does not depend on optional admin configuration.
 */
export async function sendLoginCode(receptor: string, code: string): Promise<void> {
  const binding = await resolveTemplate('loginCode');
  const configuredTemplate = binding?.template?.trim();
  const effectiveBinding: SmsTemplateBinding = configuredTemplate
    ? {
        template: configuredTemplate,
        variables: binding?.variables?.length
          ? binding.variables
          : DEFAULT_LOGIN_TEMPLATE.variables,
      }
    : DEFAULT_LOGIN_TEMPLATE;

  const variables = effectiveBinding.variables.length
    ? effectiveBinding.variables
    : DEFAULT_LOGIN_TEMPLATE.variables;

  const origin = getSmsOtpOrigin();
  const data: Record<string, unknown> = {
    code,
    origin,
    webOtp: origin ? `@${origin} #${code}` : code,
  };
  variables.forEach((variable, index) => {
    if (typeof data[variable] === 'undefined') {
      data[variable] = index === 0 ? code : '';
    }
  });

  let sent = await sendTemplateSms(effectiveBinding, receptor, data);

  // A stale/removed admin template must not lock every customer out. Keep the
  // configured template as the first choice, then retry once with the known
  // provider template. This is deliberately limited to login OTPs and never
  // changes transactional SMS templates or retries an arbitrary message.
  if (!sent && effectiveBinding.template !== DEFAULT_LOGIN_TEMPLATE.template) {
    sent = await sendTemplateSms(DEFAULT_LOGIN_TEMPLATE, receptor, { code });
  }
  if (!sent) {
    throw new Error('SMS provider rejected the verification code request');
  }
}

/** Optional transactional SMS: no-op when the admin has not configured a template. */
export async function sendOrderConfirmationSms(
  receptor: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  return sendTransactionalSms('orderConfirmation', receptor, data);
}

export async function sendPaymentReceiptSms(
  receptor: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  return sendTransactionalSms('paymentReceipt', receptor, data);
}

export async function sendOrderProcessingSms(
  receptor: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  return sendTransactionalSms('orderProcessing', receptor, data);
}

export async function sendShipmentTrackingSms(
  receptor: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  return sendTransactionalSms('shipmentTracking', receptor, data);
}

export async function sendCourierSnappSms(receptor: string, data: Record<string, unknown>) {
  const sent = await sendTransactionalSms('courierSnapp', receptor, data);
  return sent || sendShipmentTrackingSms(receptor, data);
}

export async function sendCourierMotorSms(receptor: string, data: Record<string, unknown>) {
  const sent = await sendTransactionalSms('courierMotor', receptor, data);
  return sent || sendShipmentTrackingSms(receptor, data);
}

export async function sendOrderCompletedSms(
  receptor: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  return sendTransactionalSms('orderCompleted', receptor, data);
}

export async function sendReviewRequestSms(
  receptor: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  return sendTransactionalSms('reviewRequest', receptor, data);
}

/**
 * Welcome message for a walk-in customer who left their number at the in-store
 * kiosk. This deliberately uses Ghasedak's normal single-SMS endpoint, not OTP
 * templates; the message is an operational acknowledgement of the captured
 * phone number.
 */
export async function sendWalkInWelcomeSms(
  receptor: string,
  data: Record<string, unknown> = {},
): Promise<boolean> {
  const phone = typeof data.phone === 'string' && data.phone.trim() ? data.phone.trim() : receptor;
  const lineNumber = getLineNumber();
  return postGhasedakTo(GHASEDAK_SINGLE_SMS_ENDPOINT, {
    ...(lineNumber ? { lineNumber } : {}),
    receptor,
    message: await buildWalkInMessage(phone),
    clientReferenceId: `walk-in-${phone}`,
    udh: false,
  });
}

export type BulkSmsResult = {
  /** Numbers we attempted to reach. */
  attempted: number;
  /** Numbers in batches the provider accepted. */
  sent: number;
  /** Numbers in batches the provider rejected. */
  failed: number;
  /** How many provider requests were made. */
  batches: number;
};

/**
 * Send one message to many numbers.
 *
 * Uses the provider's bulk endpoint rather than a loop of single sends: the docs
 * call this out as the efficient path, and a campaign to a few thousand walk-in
 * numbers would otherwise be a few thousand HTTP round trips.
 *
 * Partial success is a real outcome and is reported as such — one bad batch must
 * not be presented to the shop as "the campaign failed" when most of it landed.
 */
export async function sendBulkSms(
  receptors: string[],
  message: string,
  clientReferenceId?: string,
): Promise<BulkSmsResult> {
  const unique = Array.from(new Set(receptors.map((value) => value.trim()).filter(Boolean)));
  const trimmedMessage = message.trim();
  if (isPadiraSystemDisabled('bulkSms') || !unique.length || !trimmedMessage) {
    return { attempted: 0, sent: 0, failed: 0, batches: 0 };
  }

  const lineNumber = getLineNumber();
  const result: BulkSmsResult = { attempted: unique.length, sent: 0, failed: 0, batches: 0 };

  for (let index = 0; index < unique.length; index += BULK_SMS_CHUNK_SIZE) {
    const batch = unique.slice(index, index + BULK_SMS_CHUNK_SIZE);
    result.batches += 1;
    const ok = await postGhasedakTo(GHASEDAK_BULK_SMS_ENDPOINT, {
      ...(lineNumber ? { lineNumber } : {}),
      receptors: batch,
      message: trimmedMessage,
      ...(clientReferenceId ? { clientReferenceId: `${clientReferenceId}-${result.batches}` } : {}),
      udh: false,
    });
    if (ok) result.sent += batch.length;
    else result.failed += batch.length;
  }

  return result;
}

/** Returns true when an SMS was actually dispatched (template configured). */
export async function sendStockNotificationSms(
  receptor: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  return sendTransactionalSms('stockNotification', receptor, data);
}
