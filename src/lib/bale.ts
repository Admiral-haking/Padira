import { axiosRequest } from '@/utils/axios-request';
import { existsSync, readFileSync, statfsSync, unlinkSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import os from 'node:os';
import { loadSiteConfig } from '@/lib/cache';
import type { InvoiceDocument } from '@/models/orders/Invoice';
import {
  buildBaleInvoicePhotoMessages,
  buildBaleInvoiceProgressMessage,
  buildBaleInvoiceReplyMarkup,
  buildBaleInvoiceStatusMessage,
  buildBaleLowStockMessage,
  buildBaleMarketplacePhotoMessages,
  buildBaleMarketplacePurchaseMessage,
  buildBaleMarketplaceReplyMarkup,
  buildBaleSuccessfulPurchaseMessage,
} from '@/lib/bale-formatters';
import { getSiteConfig, updateSiteConfig } from '@/services/settings/settingsService';
import { BaleNotificationLogModel } from '@/models/notifications/BaleNotificationLog';
import { InvoiceModel } from '@/models/orders/Invoice';
import ProductModel from '@/models/catalog/Product';
import { getMarketplaceHealth } from '@/services/marketplace/health';
import { getOperationalMetrics } from '@/services/observability/operational-metrics';
import type {
  BalePhotoMessage,
  BaleReplyMarkup,
  MarketplacePurchaseNotification,
} from '@/lib/bale-types';
import { resolveStoreName } from '@/services/settings/storeName';

const BALE_API_BASE_URL = 'https://tapi.bale.ai';
const BALE_TEXT_LIMIT = 3900;
const BALE_REQUEST_TIMEOUT_MS = 15_000;
const BALE_MAX_ATTEMPTS = 3;
const BALE_BLOCKED_CHAT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

class BaleApiError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    readonly retryAfterMs = 0,
  ) {
    super(message);
    this.name = 'BaleApiError';
  }
}

function isBlockedChatError(error: unknown): boolean {
  const text = String(error instanceof Error ? error.message : (error ?? '')).toLowerCase();
  return text.includes('bot was blocked by the user') || text.includes('chat not found');
}

type BaleConfigValues = Record<
  | 'balePurchaseNotificationsEnabled'
  | 'baleBotToken'
  | 'baleAdminChatIds'
  | 'baleSeniorAdminChatIds'
  | 'baleAutoRegisterAdmins'
  | 'baleSendPhotosEnabled'
  | 'baleNotifyStatusChanges'
  | 'baleNotifyCancellations'
  | 'baleNotifyLowStock'
  | 'baleDailySummaryEnabled'
  | 'baleMessageTemplate',
  unknown
>;

type BaleConfig = {
  enabled: boolean;
  token: string;
  adminChatIds: string[];
  seniorAdminChatIds: string[];
  autoRegisterAdmins: boolean;
  sendPhotos: boolean;
  notifyStatusChanges: boolean;
  notifyCancellations: boolean;
  notifyLowStock: boolean;
  dailySummaryEnabled: boolean;
  messageTemplate: string;
};

type BaleWebhookInfo = {
  url?: string;
  pending_update_count?: number;
  has_custom_certificate?: boolean;
  last_error_date?: number;
  last_error_message?: string;
  max_connections?: number;
  ip_address?: string;
};

type NotifyOptions = {
  dedupeKey?: string;
  type: string;
  replyMarkup?: BaleReplyMarkup;
  payloadSummary?: string;
  requirePurchaseNotificationsEnabled?: boolean;
};

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function parseAdminChatIds(value: unknown): string[] {
  return clean(value)
    .split(/[\n,،;؛\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

async function sendBaleMessage(
  token: string,
  chatId: string,
  text: string,
  replyMarkup?: BaleReplyMarkup,
): Promise<void> {
  const chunks = splitBaleText(text);
  for (let index = 0; index < chunks.length; index += 1) {
    const isLast = index === chunks.length - 1;
    await postBale(token, 'sendMessage', {
      chat_id: chatId,
      text: chunks[index],
      ...(isLast && replyMarkup?.inline_keyboard.length ? { reply_markup: replyMarkup } : {}),
    });
  }
}

async function sendBaleMessageWithRetry(
  token: string,
  chatId: string,
  text: string,
  replyMarkup?: BaleReplyMarkup,
): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < BALE_MAX_ATTEMPTS; attempt += 1) {
    try {
      await sendBaleMessage(token, chatId, text, replyMarkup);
      return;
    } catch (error) {
      lastError = error;
      const retryable = !(error instanceof BaleApiError) || error.retryable;
      if (!retryable || attempt >= BALE_MAX_ATTEMPTS - 1) break;
      const retryAfter = error instanceof BaleApiError ? error.retryAfterMs : 0;
      const backoff = Math.min(10_000, 500 * 2 ** attempt);
      await new Promise((resolve) => setTimeout(resolve, Math.max(backoff, retryAfter)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function sendBalePhoto(
  token: string,
  chatId: string,
  photo: BalePhotoMessage,
): Promise<void> {
  const photoUrl = absoluteUrl(photo.photo);
  if (!/^https?:\/\//i.test(photoUrl)) {
    throw new Error(`Bale photo URL must be absolute: ${photo.photo}`);
  }
  await postBale(token, 'sendPhoto', {
    chat_id: chatId,
    photo: photoUrl,
    caption: photo.caption,
  });
}

async function postBale(
  token: string,
  method:
    | 'getMe'
    | 'sendMessage'
    | 'sendPhoto'
    | 'answerCallbackQuery'
    | 'setWebhook'
    | 'deleteWebhook'
    | 'getWebhookInfo',
  body: Record<string, unknown>,
): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BALE_REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await axiosRequest(`${BALE_API_BASE_URL}/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new BaleApiError(`Bale ${method} timed out after ${BALE_REQUEST_TIMEOUT_MS}ms`, true);
    }
    throw new BaleApiError(error instanceof Error ? error.message : String(error), true);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const details = await response.text().catch(() => '');
    const errorText = details.trim() || response.statusText;
    const retryAfterMs = parseRetryAfter(response.headers.get('retry-after'));
    throw new BaleApiError(
      `Bale ${method} failed (HTTP ${response.status}): ${errorText}`,
      response.status === 408 || response.status === 429 || response.status >= 500,
      retryAfterMs,
    );
  }

  const payload = (await response.json().catch(() => null)) as {
    ok?: boolean;
    description?: string;
    result?: unknown;
    parameters?: { retry_after?: number };
  } | null;
  if (payload && payload.ok === false) {
    const retryAfterMs = Math.max(0, Number(payload.parameters?.retry_after ?? 0) * 1000);
    const description = payload.description || `Bale ${method} failed`;
    throw new BaleApiError(
      description,
      Boolean(retryAfterMs) ||
        /too many|rate.?limit|timeout|temporar|server error/i.test(description),
      retryAfterMs,
    );
  }
  return payload?.result;
}

function parseRetryAfter(value: string | null): number {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 60_000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, Math.min(date - Date.now(), 60_000)) : 0;
}

function absoluteUrl(value: string): string {
  const normalized = withOriginalMediaType(value);
  if (/^https?:\/\//i.test(normalized)) return normalized;
  const base = (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  if (!base || !normalized.startsWith('/')) return normalized;
  return new URL(normalized, base.endsWith('/') ? base : `${base}/`).toString();
}

function withOriginalMediaType(value: string): string {
  if (!/\/api\/media\//.test(value)) return value;
  try {
    const url = value.startsWith('http') ? new URL(value) : new URL(value, 'https://local.invalid');
    url.searchParams.set('type', 'original');
    if (value.startsWith('http')) return url.toString();
    return `${url.pathname}${url.search}`;
  } catch {
    return value.includes('?') ? `${value}&type=original` : `${value}?type=original`;
  }
}

function splitBaleText(text: string): string[] {
  if (text.length <= BALE_TEXT_LIMIT) return [text];
  const chunks: string[] = [];
  let current = '';
  for (const block of text.split(/\n\n+/)) {
    const next = current ? `${current}\n\n${block}` : block;
    if (next.length <= BALE_TEXT_LIMIT) {
      current = next;
      continue;
    }
    if (current) chunks.push(current);
    if (block.length <= BALE_TEXT_LIMIT) {
      current = block;
      continue;
    }
    for (let i = 0; i < block.length; i += BALE_TEXT_LIMIT) {
      chunks.push(block.slice(i, i + BALE_TEXT_LIMIT));
    }
    current = '';
  }
  if (current) chunks.push(current);
  return chunks;
}

async function renderBaleMessageTemplate(message: string, template: string): Promise<string> {
  const source = template.trim();
  if (!source) return message;
  const date = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(),
  );
  const rendered = source
    .replaceAll('{{message}}', message)
    .replaceAll('{{date}}', date)
    .replaceAll('{{site}}', await resolveStoreName());
  return source.includes('{{message}}') ? rendered : `${rendered}\n\n${message}`;
}

export async function getBaleConfig(): Promise<BaleConfig> {
  // Webhook authorization must see role changes immediately. The cached loader
  // can otherwise keep an old senior-admin list in one PM2 process.
  const config = await getSiteConfig();
  const values = (config?.values ?? {}) as BaleConfigValues;
  return {
    enabled: values.balePurchaseNotificationsEnabled === true,
    token: clean(values.baleBotToken),
    adminChatIds: parseAdminChatIds(values.baleAdminChatIds),
    seniorAdminChatIds: parseAdminChatIds(values.baleSeniorAdminChatIds),
    autoRegisterAdmins: values.baleAutoRegisterAdmins === true,
    sendPhotos: values.baleSendPhotosEnabled !== false,
    notifyStatusChanges: values.baleNotifyStatusChanges !== false,
    notifyCancellations: values.baleNotifyCancellations !== false,
    notifyLowStock: values.baleNotifyLowStock === true,
    dailySummaryEnabled: values.baleDailySummaryEnabled === true,
    messageTemplate: clean(values.baleMessageTemplate),
  };
}

export async function setBaleMessageTemplate(template: string): Promise<string> {
  const normalized = String(template ?? '')
    .trim()
    .slice(0, 1000);
  const values = { ...(((await loadSiteConfig())?.values ?? {}) as Record<string, unknown>) };
  values.baleMessageTemplate = normalized;
  await updateSiteConfig({ values } as never);
  return normalized;
}

async function notifyBaleText(
  message: string,
  photos: BalePhotoMessage[] = [],
  options: NotifyOptions,
): Promise<void> {
  const config = await getBaleConfig();

  if (
    options.requirePurchaseNotificationsEnabled &&
    (!config.enabled || !config.token || config.adminChatIds.length === 0)
  ) {
    return;
  }
  if (!config.token || config.adminChatIds.length === 0) return;
  const renderedMessage = await renderBaleMessageTemplate(message, config.messageTemplate);

  const results = await Promise.allSettled(
    config.adminChatIds.map(async (chatId) => {
      const blockedSince = new Date(Date.now() - BALE_BLOCKED_CHAT_COOLDOWN_MS);
      const blocked = await BaleNotificationLogModel.exists({
        chatId,
        status: 'skipped',
        lastError: 'bale_chat_blocked',
        updatedAt: { $gte: blockedSince },
      });
      if (blocked) return;
      const dedupeKey = options.dedupeKey ? `${options.dedupeKey}:${chatId}` : undefined;
      if (dedupeKey) {
        // Claim the unique key before calling Bale so parallel sync workers
        // cannot all send the same alert before one writes its log.
        try {
          await BaleNotificationLogModel.create({
            dedupeKey,
            type: options.type,
            chatId,
            status: 'sending',
            attempts: 0,
            payloadSummary: options.payloadSummary,
          });
        } catch (error) {
          if (
            error instanceof Error &&
            'code' in error &&
            (error as { code?: number }).code === 11000
          ) {
            return;
          }
          throw error;
        }
      }
      try {
        await sendBaleMessageWithRetry(config.token, chatId, renderedMessage, options.replyMarkup);
        const photoErrors: string[] = [];
        if (config.sendPhotos) {
          for (const photo of photos) {
            try {
              await sendBalePhoto(config.token, chatId, photo);
            } catch (error) {
              photoErrors.push(error instanceof Error ? error.message : String(error));
            }
          }
        }
        if (dedupeKey) {
          await BaleNotificationLogModel.findOneAndUpdate(
            { dedupeKey },
            {
              $set: {
                type: options.type,
                chatId,
                status: 'sent',
                sentAt: new Date(),
                lastError: photoErrors.length
                  ? `Some photos failed: ${photoErrors.slice(0, 3).join(' | ')}`
                  : undefined,
                payloadSummary: options.payloadSummary,
              },
              $inc: { attempts: 1 },
            },
            { upsert: true },
          );
        }
      } catch (error) {
        if (dedupeKey) {
          await BaleNotificationLogModel.findOneAndUpdate(
            { dedupeKey },
            {
              $set: {
                type: options.type,
                chatId,
                status: isBlockedChatError(error) ? 'skipped' : 'failed',
                lastError: isBlockedChatError(error)
                  ? 'bale_chat_blocked'
                  : error instanceof Error
                    ? error.message
                    : String(error),
                payloadSummary: options.payloadSummary,
              },
              $inc: { attempts: 1 },
            },
            { upsert: true },
          );
        }
        if (isBlockedChatError(error)) return;
        throw error;
      }
    }),
  );
  results.forEach((result) => {
    if (result.status === 'rejected') {
      console.warn('Bale purchase notification failed', result.reason);
    }
  });
}

export async function notifyBaleSuccessfulPurchase(invoice: InvoiceDocument): Promise<void> {
  await notifyBaleText(
    buildBaleSuccessfulPurchaseMessage(invoice),
    buildBaleInvoicePhotoMessages(invoice),
    {
      dedupeKey: `invoice:${invoice._id}:paid`,
      type: 'purchase:invoice',
      replyMarkup: buildBaleInvoiceReplyMarkup(invoice),
      payloadSummary: invoice.number,
      requirePurchaseNotificationsEnabled: true,
    },
  );
}

export async function notifyBaleMarketplacePurchase(
  order: MarketplacePurchaseNotification,
): Promise<void> {
  await notifyBaleText(
    buildBaleMarketplacePurchaseMessage(order),
    buildBaleMarketplacePhotoMessages(order),
    {
      dedupeKey: `marketplace:${order.serviceId}:${order.orderId}:created`,
      type: 'purchase:marketplace',
      replyMarkup: buildBaleMarketplaceReplyMarkup(order),
      payloadSummary: order.orderId,
      requirePurchaseNotificationsEnabled: true,
    },
  );
}

export async function notifyBaleInvoiceProgressChange(
  invoice: InvoiceDocument,
  progressLabel: string,
): Promise<void> {
  const config = await getBaleConfig();
  if (!config.notifyStatusChanges) return;
  await notifyBaleText(buildBaleInvoiceProgressMessage(invoice, progressLabel), [], {
    dedupeKey: `invoice:${invoice._id}:progress:${progressLabel}:${Date.now()}`,
    type: 'invoice:progress',
    replyMarkup: buildBaleInvoiceReplyMarkup(invoice),
    payloadSummary: invoice.number,
  });
}

export async function notifyBaleInvoiceStatusChange(
  invoice: InvoiceDocument,
  statusLabel: string,
): Promise<void> {
  const config = await getBaleConfig();
  if (!config.notifyStatusChanges) return;
  if (
    (invoice.status === 'canceled' || invoice.status === 'refunded') &&
    !config.notifyCancellations
  ) {
    return;
  }
  await notifyBaleText(buildBaleInvoiceStatusMessage(invoice, statusLabel), [], {
    dedupeKey: `invoice:${invoice._id}:status:${invoice.status}:${Date.now()}`,
    type: 'invoice:status',
    replyMarkup: buildBaleInvoiceReplyMarkup(invoice),
    payloadSummary: invoice.number,
  });
}

export async function notifyBaleLowStockForInvoice(invoice: InvoiceDocument): Promise<void> {
  const config = await getBaleConfig();
  if (!config.notifyLowStock) return;

  const variantIds = invoice.lines.map((line) => line.variantId).filter(Boolean);
  if (!variantIds.length) return;

  const products = await ProductModel.find(
    { 'variants._id': { $in: variantIds } },
    { title: 1, variants: 1 },
  ).lean();
  const items = products.flatMap((product) =>
    (product.variants ?? [])
      .filter((variant) => variantIds.some((id) => String(id) === String(variant._id)))
      .map((variant) => {
        const threshold = variant.inventory?.lowStockThreshold ?? 0;
        return {
          title: product.title,
          sku: variant.sku,
          quantity: variant.inventory?.quantity ?? 0,
          threshold,
        };
      })
      .filter((item) => item.threshold > 0 && item.quantity <= item.threshold),
  );

  if (!items.length) return;
  await notifyBaleText(buildBaleLowStockMessage(invoice.number, items), [], {
    dedupeKey: `invoice:${invoice._id}:low-stock`,
    type: 'inventory:low-stock',
    payloadSummary: invoice.number,
  });
}

export type SeoHealthAlert = {
  averageScore: number;
  poorPages: number;
  notIndexed: number;
  reasons: string[];
};

export type InventoryAdminAlert = {
  title: string;
  lines: string[];
  dedupeKey: string;
  payloadSummary?: string;
};

export async function notifyBaleInventoryAdminAlert(alert: InventoryAdminAlert): Promise<void> {
  await notifyBaleText(['⚠️ ' + alert.title, '', ...alert.lines].join('\n'), [], {
    dedupeKey: alert.dedupeKey,
    type: 'inventory:admin-alert',
    payloadSummary: alert.payloadSummary,
  });
}

/**
 * Send an SEO-health alert to the Bale admin chats (deduped once per day per
 * condition set), so the operator hears about a degradation — falling average
 * score, a spike in poor/not-indexed pages — before traffic drops. No-op when
 * Bale isn't configured. Caller decides *whether* to alert; this just delivers.
 */
export async function notifyBaleSeoHealth(alert: SeoHealthAlert): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const lines = [
    '⚠️ هشدار سلامت سئو',
    `میانگین امتیاز: ${alert.averageScore}`,
    `صفحات ضعیف: ${alert.poorPages}`,
    `ایندکس‌نشده: ${alert.notIndexed}`,
    '',
    ...alert.reasons.map((r) => `• ${r}`),
  ];
  await notifyBaleText(lines.join('\n'), [], {
    // One alert per condition-set per day — avoids spamming on every cron tick.
    dedupeKey: `seo-health:${day}:${alert.reasons.join('|').slice(0, 80)}`,
    type: 'seo:health',
    payloadSummary: `avg=${alert.averageScore} poor=${alert.poorPages}`,
  });
}

export async function testBaleConnection(chatId?: string): Promise<{ ok: true; bot: unknown }> {
  const config = await getBaleConfig();
  if (!config.token) throw new Error('توکن ربات بله تنظیم نشده است.');
  const bot = await postBale(config.token, 'getMe', {});
  const targets = chatId ? [chatId] : config.adminChatIds;
  if (targets.length === 0) throw new Error('هیچ چت‌آی‌دی ادمینی برای تست بله تنظیم نشده است.');
  await Promise.all(
    targets.map((target) =>
      sendBaleMessage(config.token, target, 'تست اتصال ربات بله با موفقیت انجام شد.'),
    ),
  );
  return { ok: true, bot };
}

export async function setBaleWebhook(): Promise<unknown> {
  const config = await getBaleConfig();
  if (!config.token) throw new Error('توکن ربات بله تنظیم نشده است.');
  const base = (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  if (!base) throw new Error('APP_BASE_URL یا NEXT_PUBLIC_SITE_URL تنظیم نشده است.');
  const url = new URL('/api/bale/webhook', base.endsWith('/') ? base : `${base}/`).toString();
  return postBale(config.token, 'setWebhook', { url });
}

export async function getBaleWebhookInfo(): Promise<unknown> {
  const config = await getBaleConfig();
  if (!config.token) throw new Error('توکن ربات بله تنظیم نشده است.');
  return postBale(config.token, 'getWebhookInfo', {});
}

export async function answerBaleCallbackQuery(
  callbackQueryId: string,
  text: string,
): Promise<void> {
  const config = await getBaleConfig();
  if (!config.token) return;
  await postBale(config.token, 'answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    text,
  });
}

export async function sendBaleTextToChat(
  chatId: string,
  text: string,
  replyMarkup?: BaleReplyMarkup,
): Promise<void> {
  const config = await getBaleConfig();
  if (!config.token) return;
  await sendBaleMessage(config.token, chatId, text, replyMarkup);
}

export function buildBaleAdminMenuMarkup(): BaleReplyMarkup | undefined {
  const base = clean(process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL);
  if (!base) return undefined;
  const root = base.endsWith('/') ? base.slice(0, -1) : base;
  const link = (text: string, path: string) => ({ text, url: `${root}${path}` });
  return {
    inline_keyboard: [
      [link('داشبورد', '/admin'), link('سلامت مارکت‌پلیس', '/admin/marketplace-health')],
      [link('خطاها', '/admin/error-logs'), link('موجودی', '/admin/inventory-comparison')],
      [link('سفارش‌ها', '/admin/orders'), link('بله و پیام‌ها', '/admin/bale')],
      [link('تنظیمات سایت', '/admin/settings/site-config')],
    ],
  };
}

export async function sendBaleAdminMessage(
  text: string,
  options?: { chatId?: string; replyMarkup?: BaleReplyMarkup },
): Promise<void> {
  const config = await getBaleConfig();
  if (!config.token) throw new Error('توکن ربات بله تنظیم نشده است.');
  const targets = options?.chatId ? [options.chatId] : config.adminChatIds;
  if (!targets.length) throw new Error('هیچ چت‌آی‌دی ادمینی برای بله ثبت نشده است.');
  await Promise.all(
    targets.map((chatId) => sendBaleMessage(config.token, chatId, text, options?.replyMarkup)),
  );
}

export async function getBaleAdminOverview(): Promise<{
  config: BaleConfig;
  webhook: BaleWebhookInfo | null;
  stats: {
    totalLogs: number;
    sentLogs: number;
    failedLogs: number;
    lastSentAt: string | null;
    lastFailedAt: string | null;
  };
  logs: Array<{
    _id: string;
    dedupeKey: string;
    type: string;
    chatId: string;
    status: string;
    attempts: number;
    lastError?: string;
    sentAt?: string | null;
    payloadSummary?: string;
    createdAt?: string | null;
  }>;
}> {
  const config = await getBaleConfig();
  const [webhook, logs, statsRows] = await Promise.all([
    config.token
      ? getBaleWebhookInfo()
          .then((value) => (value ?? null) as BaleWebhookInfo | null)
          .catch(() => null)
      : Promise.resolve(null),
    BaleNotificationLogModel.find({}).sort({ createdAt: -1 }).limit(60).lean(),
    BaleNotificationLogModel.aggregate([
      {
        $group: {
          _id: null,
          totalLogs: { $sum: 1 },
          sentLogs: { $sum: { $cond: [{ $eq: ['$status', 'sent'] }, 1, 0] } },
          failedLogs: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
          lastSentAt: {
            $max: {
              $cond: [{ $eq: ['$status', 'sent'] }, { $ifNull: ['$sentAt', '$createdAt'] }, null],
            },
          },
          lastFailedAt: {
            $max: {
              $cond: [{ $eq: ['$status', 'failed'] }, '$createdAt', null],
            },
          },
        },
      },
    ]),
  ]);

  const stats = statsRows[0] ?? {
    totalLogs: 0,
    sentLogs: 0,
    failedLogs: 0,
    lastSentAt: null,
    lastFailedAt: null,
  };

  return {
    config,
    webhook,
    stats: {
      totalLogs: Number(stats.totalLogs ?? 0),
      sentLogs: Number(stats.sentLogs ?? 0),
      failedLogs: Number(stats.failedLogs ?? 0),
      lastSentAt: stats.lastSentAt ? new Date(stats.lastSentAt).toISOString() : null,
      lastFailedAt: stats.lastFailedAt ? new Date(stats.lastFailedAt).toISOString() : null,
    },
    logs: logs.map((item) => ({
      _id: String(item._id),
      dedupeKey: item.dedupeKey,
      type: item.type,
      chatId: item.chatId,
      status: item.status,
      attempts: Number(item.attempts ?? 0),
      lastError: item.lastError || undefined,
      sentAt: item.sentAt ? new Date(item.sentAt).toISOString() : null,
      payloadSummary: item.payloadSummary || undefined,
      createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : null,
    })),
  };
}

export function buildBaleAdminHelpMessage(): string {
  return [
    'دستورات ربات بله',
    '',
    '/start',
    'ثبت یا نمایش chat id ادمین',
    '',
    '/help',
    'نمایش همین راهنما',
    '',
    '/chatid',
    'نمایش chat id همین گفتگو',
    '',
    '/admin senior <chatId>',
    'ارتقای chat ID به ادمین ارشد، فقط توسط ادمین ارشد',
    '',
    '/admin admin <chatId>',
    'تنزل ادمین ارشد به ادمین عادی؛ آخرین ادمین ارشد قابل تنزل نیست',
    '',
    '/admin remove <chatId>',
    'حذف دسترسی بله؛ آخرین ادمین ارشد قابل حذف نیست',
    '',
    '/admin list',
    'فهرست ادمین‌های بله',
    '',
    '/template',
    'نمایش قالب پیام اعلان‌ها',
    '/template set {{message}}',
    'ویرایش قالب با متغیرهای message/date/site',
    '',
    '/status',
    'وضعیت اتصال ربات، وبهوک و تنظیمات اصلی',
    '',
    '/dashboard',
    'داشبورد خواندنی سلامت و عملیات برای همه ادمین‌ها',
    '',
    '/system',
    'گزارش امن نسخه، Node، uptime و حافظه سرویس',
    '',
    '/network',
    'نرخ زندهٔ دریافت و ارسال داده در سرور',
    '',
    '/health',
    'سلامت واقعی مارکت‌پلیس‌ها و روند retry',
    '',
    '/release',
    'نسخه، branch و شناسه انتشار اجراشده',
    '',
    '/deploy',
    'درخواست انتشار نسخه مجاز با تأیید دومرحله‌ای؛ نمونه: /deploy main',
    '',
    '/deploy-status',
    'وضعیت build و restart انتشار بله',
    '',
    '/versions',
    'فهرست refهای مجاز برای انتشار',
    '',
    '/restart',
    'درخواست restart کنترل‌شدهٔ اپ‌های پادیرا',
    '',
    '/restart-status',
    'وضعیت آخرین restart اپ',
    '',
    '/github',
    'آخرین commit و وضعیت واقعی مخزن GitHub',
    '',
    '/metrics',
    'شاخص‌های عملیاتی ۲۴ ساعت اخیر',
    '',
    '/services',
    'وضعیت endpoint سرویس‌های سرور',
    '',
    '/sync-stock',
    'دریافت و بازسازی موجودی از مارکت‌پلیس‌ها',
    '',
    '/sync-push',
    'ارسال موجودی سیستم به مارکت‌پلیس‌ها',
    '',
    '/sync-orders',
    'همگام‌سازی سفارش‌های سرویس‌ها',
    '',
    '/sync-resume',
    'ادامهٔ worker متوقف‌شده',
    '',
    '/maintenance on|off',
    'درخواست روشن/خاموش‌کردن صفحهٔ نگهداشت؛ اجرای نهایی با confirm-on یا confirm-off',
    '',
    '/site on|off',
    'میانبر روشن/خاموش‌کردن حالت نگهداشت سایت',
    '',
    '/summary',
    'ارسال خلاصه فروش امروز برای همین چت',
    '',
    '/orders',
    'نمایش آخرین سفارش‌های پرداخت‌شده',
    '',
    '/failures',
    'نمایش خطاهای اخیر اعلان‌ها',
    '',
    '/lowstock',
    'نمایش واریانت‌های کم‌موجودی',
    '',
    '/menu',
    'نمایش منوی سریع خدمات ربات',
  ].join('\n');
}

export async function buildBaleLowStockReportMessage(): Promise<string> {
  const products = await ProductModel.find({ 'variants.inventory.quantity': { $lte: 2 } })
    .select({ title: 1, variants: 1 })
    .limit(30)
    .lean();
  const rows = products
    .flatMap((product) =>
      (product.variants ?? []).map((variant: any) => ({
        title: product.title,
        name: variant.title || variant.name || variant.barcode || variant.sku || 'بدون کد',
        quantity: Number(variant.inventory?.quantity ?? 0),
      })),
    )
    .filter((row) => row.quantity <= 2)
    .slice(0, 12);
  if (!rows.length) return 'در حال حاضر واریانت کم‌موجودی پیدا نشد.';
  return [
    'واریانت‌های کم‌موجودی',
    '',
    ...rows.map(
      (row, index) =>
        `${index + 1}. ${row.title || 'کالا'} | ${row.name} | موجودی: ${row.quantity.toLocaleString('fa-IR')}`,
    ),
  ].join('\n');
}

export async function buildBaleRecentOrdersMessage(): Promise<string> {
  const rows = await InvoiceModel.find({ status: 'paid' })
    .sort({ updatedAt: -1 })
    .limit(8)
    .select({ number: 1, grandTotal: 1, updatedAt: 1, status: 1 })
    .lean();
  if (!rows.length) return 'هنوز سفارش پرداخت‌شده‌ای ثبت نشده است.';
  return [
    'آخرین سفارش‌های پرداخت‌شده',
    '',
    ...rows.map(
      (row, index) =>
        `${index + 1}. سفارش ${row.number || 'بدون شماره'} | ${new Intl.NumberFormat('fa-IR').format(Number(row.grandTotal ?? 0))} تومان | ${new Date(row.updatedAt ?? Date.now()).toLocaleString('fa-IR')}`,
    ),
  ].join('\n');
}

export async function buildBaleRecentFailuresMessage(): Promise<string> {
  const rows = await BaleNotificationLogModel.find({ status: 'failed' })
    .sort({ createdAt: -1 })
    .limit(8)
    .select({ type: 1, chatId: 1, lastError: 1, attempts: 1, createdAt: 1 })
    .lean();
  if (!rows.length) return 'در اعلان‌های اخیر خطای ثبت‌شده‌ای وجود ندارد.';
  return [
    'خطاهای اخیر اعلان بله',
    '',
    ...rows.map(
      (row, index) =>
        `${index + 1}. ${row.type} | چت ${row.chatId} | تلاش ${row.attempts ?? 0}\n${row.lastError || 'خطای نامشخص'} | ${new Date(row.createdAt ?? Date.now()).toLocaleString('fa-IR')}`,
    ),
  ].join('\n');
}

export async function buildBaleRuntimeStatusMessage(): Promise<string> {
  const overview = await getBaleAdminOverview();
  const webhook = overview.webhook;
  const webhookUrl = typeof webhook?.url === 'string' ? webhook.url : '';
  return [
    'وضعیت ربات بله',
    '',
    `اعلان خرید: ${overview.config.enabled ? 'فعال' : 'غیرفعال'}`,
    `توکن ربات: ${overview.config.token ? 'تنظیم شده' : 'تنظیم نشده'}`,
    `تعداد چت ادمین: ${overview.config.adminChatIds.length}`,
    `ارسال عکس: ${overview.config.sendPhotos ? 'فعال' : 'غیرفعال'}`,
    `اعلان تغییر وضعیت: ${overview.config.notifyStatusChanges ? 'فعال' : 'غیرفعال'}`,
    `اعلان لغو: ${overview.config.notifyCancellations ? 'فعال' : 'غیرفعال'}`,
    `اعلان کمبود موجودی: ${overview.config.notifyLowStock ? 'فعال' : 'غیرفعال'}`,
    `خلاصه روزانه: ${overview.config.dailySummaryEnabled ? 'فعال' : 'غیرفعال'}`,
    '',
    `وبهوک: ${webhookUrl || 'ثبت نشده'}`,
    `صف وبهوک: ${Number(webhook?.pending_update_count ?? 0).toLocaleString('fa-IR')}`,
    webhook?.last_error_message
      ? `آخرین خطای وبهوک: ${webhook.last_error_message}`
      : 'آخرین خطای وبهوک: ندارد',
    '',
    `کل لاگ‌ها: ${overview.stats.totalLogs.toLocaleString('fa-IR')}`,
    `ارسال موفق: ${overview.stats.sentLogs.toLocaleString('fa-IR')}`,
    `ارسال ناموفق: ${overview.stats.failedLogs.toLocaleString('fa-IR')}`,
  ].join('\n');
}

export function buildBaleSystemReportMessage(): string {
  const memory = process.memoryUsage();
  const load = os
    .loadavg()
    .map((value) => value.toFixed(2))
    .join(' / ');
  let receivedBytes = 0;
  let transmittedBytes = 0;
  try {
    const network = readFileSync('/proc/net/dev', 'utf8');
    for (const line of network.split('\n').slice(2)) {
      const separator = line.indexOf(':');
      if (separator < 0) continue;
      const fields = line
        .slice(separator + 1)
        .trim()
        .split(/\s+/);
      receivedBytes += Number(fields[0] || 0);
      transmittedBytes += Number(fields[8] || 0);
    }
  } catch {
    // /proc is unavailable on some managed runtimes; keep the report useful.
  }
  const formatBytes = (bytes: number) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return 'در دسترس نیست';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
  };
  const commit = clean(process.env.GIT_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA);
  const environment = clean(process.env.NODE_ENV) || 'unknown';
  let disk = 'در دسترس نیست';
  try {
    const filesystem = statfsSync('/');
    const total = Number(filesystem.blocks) * Number(filesystem.bsize);
    const free = Number(filesystem.bavail) * Number(filesystem.bsize);
    disk = `${formatBytes(total - free)} مصرف‌شده از ${formatBytes(total)} | آزاد ${formatBytes(free)}`;
  } catch {
    // Some managed runtimes do not expose filesystem statistics.
  }
  return [
    'گزارش امن سیستم',
    '',
    `محیط اجرا: ${environment}`,
    `نسخه Node: ${process.version}`,
    `نسخه کد: ${commit || 'در دسترس نیست'}`,
    `Uptime: ${Math.floor(process.uptime() / 60).toLocaleString('fa-IR')} دقیقه`,
    `Load average: ${load}`,
    `حافظه RSS: ${Math.round(memory.rss / 1024 / 1024).toLocaleString('fa-IR')} MB`,
    `Heap: ${Math.round(memory.heapUsed / 1024 / 1024).toLocaleString('fa-IR')} از ${Math.round(memory.heapTotal / 1024 / 1024).toLocaleString('fa-IR')} MB`,
    `دیسک ریشه: ${disk}`,
    `شبکه RX/TX از زمان boot: ${formatBytes(receivedBytes)} / ${formatBytes(transmittedBytes)}`,
    '',
    'کنترل‌های حساس فقط از پنل امن و مسیرهای allowlist شده مجاز هستند؛ اجرای فرمان خام، خاموش‌کردن سرور و تغییر مستقیم نسخه از ربات فعال نیست.',
  ].join('\n');
}

function readNetworkBytes(): { received: number; transmitted: number } {
  let received = 0;
  let transmitted = 0;
  try {
    const network = readFileSync('/proc/net/dev', 'utf8');
    for (const line of network.split('\n').slice(2)) {
      const separator = line.indexOf(':');
      if (separator < 0) continue;
      const fields = line
        .slice(separator + 1)
        .trim()
        .split(/\s+/);
      received += Number(fields[0] || 0);
      transmitted += Number(fields[8] || 0);
    }
  } catch {
    // Managed runtimes may not expose /proc.
  }
  return { received, transmitted };
}

export async function buildBaleLiveNetworkReportMessage(): Promise<string> {
  const first = readNetworkBytes();
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const second = readNetworkBytes();
  const formatRate = (bytes: number) => {
    if (!Number.isFinite(bytes) || bytes < 0) return 'در دسترس نیست';
    const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
    let value = bytes / 2;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
  };
  return [
    'نرخ زندهٔ شبکه',
    '',
    `دریافت RX: ${formatRate(second.received - first.received)}`,
    `ارسال TX: ${formatRate(second.transmitted - first.transmitted)}`,
    'نمونه‌برداری: ۲ ثانیه از تمام رابط‌های شبکهٔ سرور',
  ].join('\n');
}

export function buildBaleReleaseReportMessage(): string {
  const commit = clean(process.env.GIT_COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA);
  const branch = clean(process.env.GIT_BRANCH || process.env.VERCEL_GIT_COMMIT_REF);
  const deployment = clean(process.env.DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID);
  const githubRepository = clean(process.env.GITHUB_REPOSITORY);
  const githubSha = clean(process.env.GITHUB_SHA);
  const githubBranch = clean(process.env.GITHUB_REF_NAME);
  const version = clean(
    process.env.APP_VERSION ||
      process.env.NEXT_PUBLIC_APP_VERSION ||
      process.env.npm_package_version,
  );
  return [
    'نسخه و انتشار اجراشده',
    '',
    `نسخه برنامه: ${version || 'تنظیم نشده'}`,
    `Commit: ${commit || 'در دسترس نیست'}`,
    `Branch: ${branch || 'در دسترس نیست'}`,
    `Deployment: ${deployment || 'در دسترس نیست'}`,
    '',
    'GitHub:',
    `Repository: ${githubRepository || 'در دسترس نیست'}`,
    `Branch: ${githubBranch || 'در دسترس نیست'}`,
    `SHA: ${githubSha || 'در دسترس نیست'}`,
    '',
    'این گزارش فقط وضعیت واقعی محیط اجرا را نشان می‌دهد؛ تغییر نسخه یا deploy از ربات بدون control-plane امن انجام نمی‌شود.',
  ].join('\n');
}

export async function buildBaleGitHubStatusMessage(): Promise<string> {
  const repository = clean(process.env.GITHUB_REPOSITORY);
  const branch = clean(process.env.GITHUB_REF_NAME || process.env.GIT_BRANCH) || 'main';
  if (!repository || !/^[^/]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
    return 'وضعیت GitHub در دسترس نیست؛ GITHUB_REPOSITORY تنظیم نشده است.';
  }
  try {
    const response = await axiosRequest(`https://api.github.com/repos/${repository}`, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'padira-bale-admin' },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return `خواندن وضعیت GitHub ناموفق بود: HTTP ${response.status}`;
    const repo = (await response.json()) as {
      default_branch?: string;
      updated_at?: string;
      pushed_at?: string;
      html_url?: string;
    };
    const branchName = repo.default_branch || branch;
    const branchResponse = await axiosRequest(
      `https://api.github.com/repos/${repository}/commits/${encodeURIComponent(branchName)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'padira-bale-admin' },
        signal: AbortSignal.timeout(5000),
      },
    );
    const commit = branchResponse.ok
      ? ((await branchResponse.json()) as {
          sha?: string;
          commit?: { message?: string; author?: { date?: string } };
        })
      : null;
    return [
      'وضعیت واقعی GitHub',
      '',
      `Repository: ${repository}`,
      `Branch: ${branchName}`,
      `آخرین SHA: ${commit?.sha?.slice(0, 12) || 'در دسترس نیست'}`,
      `پیام: ${(commit?.commit?.message || 'در دسترس نیست').split('\n')[0].slice(0, 160)}`,
      `آخرین تغییر: ${commit?.commit?.author?.date || repo.pushed_at || repo.updated_at || 'در دسترس نیست'}`,
      `لینک: ${repo.html_url || `https://github.com/${repository}`}`,
      '',
      'این گزارش خواندنی است؛ تغییر branch یا deploy از ربات بدون control-plane امن انجام نمی‌شود.',
    ].join('\n');
  } catch (error) {
    return `خواندن وضعیت GitHub ناموفق بود.\n${error instanceof Error ? error.message : 'خطای نامشخص'}`;
  }
}

export async function buildBaleMarketplaceHealthMessage(): Promise<string> {
  try {
    const health = await getMarketplaceHealth();
    const serviceRows = health.services.map(
      (service) =>
        `${service.title}: ${service.status === 'healthy' ? 'سالم' : service.status === 'warning' ? 'هشدار' : 'بحرانی'} | امتیاز ${service.score} | اتصال ${service.connected ? 'فعال' : 'قطع'} | اختلاف موجودی ${service.metrics.stockMismatches.toLocaleString('fa-IR')}`,
    );
    const retryTrend =
      'retryTrend' in health && Array.isArray((health as { retryTrend?: unknown }).retryTrend)
        ? (
            health as {
              retryTrend: Array<{ day: string; retryable: number; open: number; resolved: number }>;
            }
          ).retryTrend
        : [];
    const trend = retryTrend
      .slice(-3)
      .map(
        (item) =>
          `${item.day}: retry ${item.retryable.toLocaleString('fa-IR')} | باز ${item.open.toLocaleString('fa-IR')} | حل‌شده ${item.resolved.toLocaleString('fa-IR')}`,
      );
    return [
      'سلامت واقعی سرویس‌ها',
      '',
      ...serviceRows,
      '',
      `کل سفارش‌های باز: ${health.summary.totalOpenOrders.toLocaleString('fa-IR')}`,
      `کل اختلاف موجودی: ${health.summary.totalStockMismatches.toLocaleString('fa-IR')}`,
      `بارکدهای ناقص: ${health.summary.totalMissingBarcodes.toLocaleString('fa-IR')}`,
      '',
      'روند retry اخیر:',
      ...(trend.length ? trend : ['داده‌ای برای روند retry موجود نیست.']),
    ].join('\n');
  } catch (error) {
    return `خواندن سلامت سرویس‌ها ناموفق بود.\n${error instanceof Error ? error.message : 'خطای نامشخص'}\n\nوضعیت ربات را با /status بررسی کنید.`;
  }
}

export async function buildBaleAdminDashboardMessage(): Promise<string> {
  const [runtime, health, metrics] = await Promise.all([
    buildBaleRuntimeStatusMessage(),
    buildBaleMarketplaceHealthMessage(),
    buildBaleOperationalMetricsMessage(),
  ]);
  return ['داشبورد عملیاتی بله', '', runtime, '', health, '', metrics].join('\n');
}

export async function buildBaleOperationalMetricsMessage(): Promise<string> {
  try {
    const metrics = await getOperationalMetrics(24);
    const channels = metrics.shortfallByChannel.length
      ? metrics.shortfallByChannel.map(
          (row) =>
            `${row.channel}: ${row.units.toLocaleString('fa-IR')} واحد کسری در ${row.events.toLocaleString('fa-IR')} رخداد`,
        )
      : ['کسری کانالی ثبت نشده است.'];
    const durations = metrics.syncDurations.length
      ? metrics.syncDurations.map(
          (row) =>
            `${row.type}: میانگین ${row.averageSeconds.toLocaleString('fa-IR')} ثانیه | بیشینه ${row.maxSeconds.toLocaleString('fa-IR')} ثانیه | ${row.runs.toLocaleString('fa-IR')} اجرا`,
        )
      : ['دادهٔ مدت sync موجود نیست.'];
    const alerts = metrics.alertDelivery.length
      ? metrics.alertDelivery.map((row) => `${row.status}: ${row.count.toLocaleString('fa-IR')}`)
      : ['دادهٔ اعلان موجود نیست.'];
    return [
      'شاخص‌های عملیاتی ۲۴ ساعت اخیر',
      '',
      `oversell: ${metrics.oversellEvents.toLocaleString('fa-IR')} رخداد | ${metrics.oversellUnits.toLocaleString('fa-IR')} واحد`,
      '',
      'کسری کانال‌ها:',
      ...channels,
      '',
      'مدت sync:',
      ...durations,
      '',
      'اعلان‌ها:',
      ...alerts,
    ].join('\n');
  } catch (error) {
    return `خواندن شاخص‌های عملیاتی ناموفق بود.\n${error instanceof Error ? error.message : 'خطای نامشخص'}`;
  }
}

export async function buildBaleServiceHealthMessage(): Promise<string> {
  const endpoints = (
    process.env.BALE_HEALTH_ENDPOINTS ||
    'http://127.0.0.1:3000/api/health,http://127.0.0.1:3002/api/health,http://127.0.0.1:3010/health'
  )
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 8);
  const rows = await Promise.all(
    endpoints.map(async (endpoint) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const started = Date.now();
      try {
        const response = await axiosRequest(endpoint, {
          method: 'GET',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        return `${endpoint}: ${response.ok ? 'up' : `down HTTP ${response.status}`} (${Date.now() - started}ms)`;
      } catch (error) {
        return `${endpoint}: unknown (${error instanceof Error ? error.message : 'request failed'})`;
      } finally {
        clearTimeout(timeout);
      }
    }),
  );
  return ['وضعیت سرویس‌های سرور', '', ...rows].join('\n');
}

const BALE_DEPLOY_STATUS_FILE =
  process.env.BALE_DEPLOY_STATUS_FILE || '/tmp/padira-bale-deploy.status';
const BALE_DEPLOY_LOCK_FILE = process.env.BALE_DEPLOY_LOCK_FILE || '/tmp/padira-bale-deploy.lock';
const BALE_RESTART_STATUS_FILE =
  process.env.BALE_RESTART_STATUS_FILE || '/tmp/padira-bale-restart.status';

type BaleDeployStatus = {
  state: 'idle' | 'running' | 'succeeded' | 'failed';
  ref: string;
  startedAt?: string;
  finishedAt?: string;
  pid?: number;
  message?: string;
};

function readBaleDeployStatus(): BaleDeployStatus {
  try {
    const parsed = JSON.parse(readFileSync(BALE_DEPLOY_STATUS_FILE, 'utf8')) as BaleDeployStatus;
    if (parsed && ['idle', 'running', 'succeeded', 'failed'].includes(parsed.state)) {
      return {
        ...parsed,
        ref: parsed.ref || (parsed as BaleDeployStatus & { branch?: string }).branch || 'main',
      };
    }
  } catch {
    // No status is expected before the first Bale-triggered release.
  }
  return { state: 'idle', ref: 'main' };
}

export function getBaleDeployRefs(): string[] {
  const configured = String(process.env.BALE_ALLOWED_RELEASE_REFS || 'main')
    .split(',')
    .map((value) => value.trim())
    .filter((value) => /^[A-Za-z0-9._/-]+$/.test(value));
  return Array.from(new Set(configured.length ? configured : ['main']));
}

const deploymentRoot = process.env.ECOMMERCE_ROOT || process.cwd();

export async function buildBaleVersionListMessage(): Promise<string> {
  const configured = getBaleDeployRefs();
  const refs = await new Promise<string[]>((resolve) => {
    const child = spawn(
      '/usr/bin/git',
      ['for-each-ref', '--format=%(refname:short)', 'refs/heads', 'refs/tags'],
      {
        cwd: deploymentRoot,
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    );
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      resolve([]);
    }, 3000);
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.on('error', () => {
      clearTimeout(timer);
      resolve([]);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return resolve([]);
      resolve(
        Array.from(
          new Set(
            Buffer.concat(chunks)
              .toString('utf8')
              .split(/\r?\n/)
              .map((ref) => ref.trim())
              .filter(Boolean),
          ),
        ).slice(0, 40),
      );
    });
  });
  return [
    'نسخه‌ها و مرجع‌های واقعی مخزن',
    '',
    `نسخهٔ مجاز برای انتشار: ${configured.join('، ')}`,
    `مرجع‌های موجود: ${refs.length ? refs.join('، ') : 'در دسترس نیست'}`,
    '',
    buildBaleReleaseReportMessage(),
    '',
    'فقط نسخه‌های allowlist شده با /deploy و تأیید دومرحله‌ای قابل انتشار هستند.',
  ].join('\n');
}

export function buildBaleDeployStatusMessage(): string {
  const status = readBaleDeployStatus();
  const labels = { idle: 'آماده', running: 'در حال اجرا', succeeded: 'موفق', failed: 'ناموفق' };
  return [
    'وضعیت انتشار سایت',
    '',
    `وضعیت: ${labels[status.state]}`,
    `نسخه/مرجع: ${status.ref}`,
    status.startedAt ? `شروع: ${new Date(status.startedAt).toLocaleString('fa-IR')}` : '',
    status.finishedAt ? `پایان: ${new Date(status.finishedAt).toLocaleString('fa-IR')}` : '',
    status.pid ? `PID: ${status.pid}` : '',
    status.message ? `جزئیات: ${status.message}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function startBaleMainDeploy(ref = 'main'): BaleDeployStatus {
  if (!getBaleDeployRefs().includes(ref)) throw new Error('deploy_ref_not_allowed');
  const current = readBaleDeployStatus();
  if (current.state === 'running' && current.pid) {
    try {
      process.kill(current.pid, 0);
      return current;
    } catch {
      /* stale status */
    }
  }
  if (existsSync(BALE_DEPLOY_LOCK_FILE)) throw new Error('deploy_already_locked');
  writeFileSync(BALE_DEPLOY_LOCK_FILE, `${process.pid}\n`, { flag: 'wx' });
  const started: BaleDeployStatus = { state: 'running', ref, startedAt: new Date().toISOString() };
  writeFileSync(BALE_DEPLOY_STATUS_FILE, JSON.stringify(started));
  const shellRef = ref.replace(/'/g, "'\\''");
  const checkout =
    ref === 'main'
      ? 'git checkout main && git pull --ff-only origin main'
      : `git fetch --all --tags --prune && git checkout --detach '${shellRef}'`;
  const child = spawn(
    '/bin/bash',
    ['-lc', `cd "$ECOMMERCE_ROOT" && ${checkout} && bash scripts/deploy-production.sh local`],
    {
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, ECOMMERCE_ROOT: deploymentRoot, DEPLOY_BRANCH: ref },
    },
  );
  const running = { ...started, pid: child.pid } satisfies BaleDeployStatus;
  writeFileSync(BALE_DEPLOY_STATUS_FILE, JSON.stringify(running));
  child.on('error', (error) => {
    writeFileSync(
      BALE_DEPLOY_STATUS_FILE,
      JSON.stringify({
        ...readBaleDeployStatus(),
        state: 'failed',
        finishedAt: new Date().toISOString(),
        message: error.message,
      } satisfies BaleDeployStatus),
    );
    try {
      unlinkSync(BALE_DEPLOY_LOCK_FILE);
    } catch {
      /* already removed */
    }
  });
  child.on('exit', (code) => {
    writeFileSync(
      BALE_DEPLOY_STATUS_FILE,
      JSON.stringify({
        ...readBaleDeployStatus(),
        state: code === 0 ? 'succeeded' : 'failed',
        finishedAt: new Date().toISOString(),
        message:
          code === 0
            ? 'build و restart با موفقیت پایان یافت.'
            : `فرآیند با کد ${code ?? 'نامشخص'} پایان یافت.`,
      } satisfies BaleDeployStatus),
    );
    try {
      unlinkSync(BALE_DEPLOY_LOCK_FILE);
    } catch {
      /* already removed */
    }
  });
  child.unref();
  return running;
}

export function buildBaleRestartStatusMessage(): string {
  try {
    const status = JSON.parse(readFileSync(BALE_RESTART_STATUS_FILE, 'utf8')) as {
      state?: string;
      startedAt?: string;
      message?: string;
    };
    return [
      'وضعیت ریست اپ پادیرا',
      '',
      `وضعیت: ${status.state === 'running' ? 'در حال اجرا' : status.state === 'succeeded' ? 'موفق' : 'ناموفق'}`,
      status.startedAt ? `شروع: ${new Date(status.startedAt).toLocaleString('fa-IR')}` : '',
      status.message ? `جزئیات: ${status.message}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  } catch {
    return 'برای اپ پادیرا هنوز ریستی ثبت نشده است.';
  }
}

export function startBaleAppRestart(): void {
  const startedAt = new Date().toISOString();
  writeFileSync(BALE_RESTART_STATUS_FILE, JSON.stringify({ state: 'running', startedAt }));
  const pm2 = process.env.BALE_PM2_BIN || 'pm2';
  const child = spawn(pm2, ['restart', 'app', 'app-2', '--update-env'], {
    detached: true,
    stdio: 'ignore',
  });
  child.on('error', (error) =>
    writeFileSync(
      BALE_RESTART_STATUS_FILE,
      JSON.stringify({ state: 'failed', startedAt, message: error.message }),
    ),
  );
  child.on('exit', (code) =>
    writeFileSync(
      BALE_RESTART_STATUS_FILE,
      JSON.stringify({
        state: code === 0 ? 'succeeded' : 'failed',
        startedAt,
        message:
          code === 0
            ? 'اپ‌های پادیرا restart شدند.'
            : `فرآیند با کد ${code ?? 'نامشخص'} پایان یافت.`,
      }),
    ),
  );
  child.unref();
}

export async function registerBaleAdminChat(
  chatId: string,
  role: 'admin' | 'senior' = 'admin',
): Promise<boolean> {
  const configDoc = await loadSiteConfig();
  const values = { ...((configDoc?.values ?? {}) as Record<string, unknown>) };
  const current = parseAdminChatIds(values.baleAdminChatIds);
  const wasAdmin = current.includes(chatId);
  if (!wasAdmin) values.baleAdminChatIds = [...current, chatId].join('\n');
  const senior = parseAdminChatIds(values.baleSeniorAdminChatIds);
  const wasSenior = senior.includes(chatId);
  if (role === 'senior') {
    if (!senior.includes(chatId)) values.baleSeniorAdminChatIds = [...senior, chatId].join('\n');
  }
  if (wasAdmin && role !== 'senior') return false;
  if (wasAdmin && role === 'senior' && wasSenior) return false;
  await updateSiteConfig({ values } as never);
  return true;
}

export async function demoteBaleAdminChat(chatId: string): Promise<boolean> {
  const configDoc = await loadSiteConfig();
  const values = { ...((configDoc?.values ?? {}) as Record<string, unknown>) };
  const senior = parseAdminChatIds(values.baleSeniorAdminChatIds);
  if (!senior.includes(chatId)) return false;
  values.baleSeniorAdminChatIds = senior.filter((id) => id !== chatId).join('\n');
  await updateSiteConfig({ values } as never);
  return true;
}

export async function removeBaleAdminChat(chatId: string): Promise<boolean> {
  const configDoc = await loadSiteConfig();
  const values = { ...((configDoc?.values ?? {}) as Record<string, unknown>) };
  const admins = parseAdminChatIds(values.baleAdminChatIds);
  const senior = parseAdminChatIds(values.baleSeniorAdminChatIds);
  if (!admins.includes(chatId) && !senior.includes(chatId)) return false;
  values.baleAdminChatIds = admins.filter((id) => id !== chatId).join('\n');
  values.baleSeniorAdminChatIds = senior.filter((id) => id !== chatId).join('\n');
  await updateSiteConfig({ values } as never);
  return true;
}

export async function getBaleMaintenanceMode(): Promise<boolean> {
  const config = await loadSiteConfig();
  const raw = (config?.values as Record<string, unknown> | undefined)?.maintenanceMode;
  return raw === true || raw === 'true';
}

export async function setBaleMaintenanceMode(enabled: boolean): Promise<void> {
  const config = await loadSiteConfig();
  const values = {
    ...((config?.values ?? {}) as Record<string, unknown>),
    maintenanceMode: enabled,
  };
  await updateSiteConfig({ values } as never);
}

export async function sendBaleDailySummaryNow(): Promise<void> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const paid = await InvoiceModel.find({ status: 'paid', updatedAt: { $gte: start } }).lean();
  const revenue = paid.reduce((sum, invoice) => sum + (invoice.grandTotal ?? 0), 0);
  // A quiet Holoo day caused by a broken connection reads exactly like a quiet
  // day with no sales unless the summary states both sides.
  let holooLines: string[] = [];
  try {
    const { getHolooDailySummary, formatHolooDailySummaryLines } =
      await import('@/services/holoo/daily-summary');
    holooLines = ['', ...formatHolooDailySummaryLines(await getHolooDailySummary())];
  } catch {
    /* the sales summary must still go out if the Holoo read fails */
  }
  await notifyBaleText(
    [
      'خلاصه فروش امروز',
      '',
      `تعداد سفارش‌های پرداخت‌شده: ${paid.length}`,
      `فروش سایت: ${new Intl.NumberFormat('fa-IR').format(revenue)} تومان`,
      ...holooLines,
    ].join('\n'),
    [],
    {
      dedupeKey: `daily-summary:${start.toISOString().slice(0, 10)}:${Date.now()}`,
      type: 'summary:daily',
      payloadSummary: start.toISOString().slice(0, 10),
    },
  );
}
