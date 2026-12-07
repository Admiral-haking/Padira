import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { chatCompletionWithRetry } from '@/utils/ai-proxy';
import { clampChatHistory } from '@/ai/prompt-payloads';
import { assistantAiDisabledError, loadAssistantAiProvider } from '@/services/ai/assistantProvider';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import {
  buildVariantsAssistantContext,
  resolveVariantIdForAssistant,
} from '@/services/inventory/variantsAssistantContext';
import { applyVariantsAssistantPlan } from '@/services/inventory/variantsAssistantActions';

export const runtime = 'nodejs';

const flexibleText = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim().slice(0, 16000) : value),
  z.string().min(1),
);
const requestSchema = z.object({
  message: flexibleText,
  variantId: z.string().trim().max(100).optional(),
  barcode: z.string().trim().max(160).optional(),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: flexibleText }))
    .max(24)
    .optional(),
});

async function buildContext(input: { variantId?: string; barcode?: string }) {
  return buildVariantsAssistantContext(input);
}

function barcodeFromConversation(input: {
  message: string;
  barcode?: string;
  history?: { content: string }[];
}) {
  if (input.barcode?.trim()) return input.barcode.trim();
  const source = [input.message, ...(input.history ?? []).map((item) => item.content)].join(' ');
  return source.match(/\b\d{3}-\d{6,}\b/)?.[0];
}

function repairReply(plan: Awaited<ReturnType<typeof applyVariantsAssistantPlan>>) {
  const rows = plan.results.flatMap((result) => {
    if (!('serviceResults' in result)) return [];
    return Object.entries(result.serviceResults ?? {}).map(([key, service]) => ({
      key,
      ok: service.status === 'succeeded',
      error: service.error,
    }));
  });
  const details = rows.length
    ? rows
        .map(
          (row) => `${row.key}: ${row.ok ? 'تأیید شد' : `ناموفق - ${row.error ?? 'خطای نامشخص'}`}`,
        )
        .join('\n')
    : plan.results
        .map(
          (row) => `${row.barcode ?? row.variantId}: ${row.error ?? 'اتصال قابل ارسال پیدا نشد'}`,
        )
        .join('\n');
  const failed = plan.results.filter((result) => result.status === 'rejected').length;
  const noConfirmedWork =
    plan.results.length === 0 ||
    plan.results.some((result) => {
      if (!('attempted' in result)) return true;
      return result.attempted <= 0 || result.succeeded <= 0;
    });
  return failed || noConfirmedWork
    ? `اصلاح خودکار اجرا شد، اما ${failed} واریانت هنوز مشکل دارد. نتیجه هر اتصال:\n${details}`
    : `اصلاح خودکار با read-back تأیید شد. نتیجه هر اتصال:\n${details}`;
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission(request, 'products:read');
    const input = requestSchema.parse(await request.json());
    const configuredProvider = await loadAssistantAiProvider();
    if (configuredProvider === 'off') throw assistantAiDisabledError();
    // This workflow is deliberately DeepSeek-backed. Ollama is not an allowed
    // provider for the inventory assistant because production marketplace
    // diagnosis must not depend on a local model process being alive.
    const provider = 'deepseek' as const;
    const conversationBarcode = barcodeFromConversation(input);
    const context = await buildContext({ ...input, barcode: conversationBarcode });
    // Persian input may contain a zero-width non-joiner between imperative
    // words. Normalize it before intent detection so "درست‌کن" cannot fall
    // back to a read-only explanation.
    const normalizedCommand = input.message.replace(/[\u200c\u200d]/g, ' ');
    // A user asking about a concrete discrepancy is asking for operational
    // help, not another diagnostic essay. Once the row/barcode is known, send
    // it through the same ordered API path as the explicit repair button.
    const explicitRepairRequested =
      /(?:درست|اصلاح|رفع|اعمال|همگام|sync|ارسال\s*مجدد|مغایرت|اختلاف|مشکل|شکست|ناموفق|صفر\s*شد|برگرد)/i.test(
        normalizedCommand,
      );
    // Once a concrete row is selected, a question such as "چرا موجودی ست
    // نمی‌شود؟" is also an operational repair request. This prevents the
    // assistant from returning the old clarification essay after the user has
    // already supplied an unambiguous variant target.
    const addressedOperationalQuestion = Boolean(
      (input.variantId || conversationBarcode) &&
      /(?:موجودی|قیمت|sync|سینک|ست|مارکت.?پلیس|واریانت|read.?back|لاگ)/i.test(normalizedCommand),
    );
    const repairRequested = explicitRepairRequested || addressedOperationalQuestion;
    const contextVariantId = String((context as { variantId?: unknown })?.variantId ?? '');
    const repairVariantId = repairRequested
      ? await resolveVariantIdForAssistant(input.variantId || contextVariantId, conversationBarcode)
      : undefined;
    if (repairRequested && repairVariantId) {
      const writeUser = await requirePermission(request, 'products:write');
      await connectMongoose();
      const plan = await applyVariantsAssistantPlan({
        variantIds: [repairVariantId],
        apply: 'both',
      });
      const reply = repairReply(plan);
      logAuditLater({
        action: 'update',
        entity: 'inventory-variants-assistant',
        entityId: repairVariantId,
        summary: 'اصلاح خودکار واریانت به درخواست صریح کاربر',
        actor: actorFromUser(writeUser),
        severity: 'high',
        metadata: { mode: 'auto-repair', plan },
        ...requestContext(request),
      });
      return NextResponse.json({ ok: true, reply, action: 'auto-repair', results: plan.results });
    }
    const completionBody = {
      model: 'deepseek-v4-flash',
      messages: [
        {
          role: 'system',
          content:
            'تو دستیار عملیاتی بخش تنوع محصولات هستی. context شامل اطلاعات سایت، رکوردهای دیجی‌کالا/باسلام/اسنپ‌شاپ، jobها، لاگ‌ها، تبادل‌های sync و مستندات است. فقط بر اساس context پاسخ بده و اگر داده کافی نیست صریح بگو. وقتی کاربر برای واریانت مشخص از «درست کردن، مغایرت، اختلاف، شکست، صفر شدن یا اعمال» حرف می‌زند، مسیر عملیاتی قبل از این پاسخ اجرا می‌شود؛ نتیجه را فقط از پاسخ API بخوان و هرگز موفقیت کاذب اعلام نکن. اختلاف را با عددهای سایت، رزرو، مقدار ارسالی، مقدار مشاهده‌شده و وضعیت job تفکیک کن. پاسخ فارسی، دقیق، اجرایی و شامل علت، سطح اطمینان، اقدام پیشنهادی و منابع باشد. اطلاعات محرمانه مثل token، cookie، authorization و secret را بازگو نکن. در پایان پاسخ، منابع را با برچسب «منابع» و نام لاگ، marketplace یا فایل مستندات مرتبط ذکر کن.\nCONTEXT:\n' +
            JSON.stringify(context),
        },
        ...clampChatHistory(input.history ?? []),
        { role: 'user', content: input.message },
      ],
      temperature: 0.1,
    };
    const { data } = await chatCompletionWithRetry(completionBody, {
      provider,
      retries: 1,
      cacheTask: 'inventory-variants-assistant',
      maxTokens: 1400,
    });
    const reply = String(data?.choices?.[0]?.message?.content ?? '');
    logAuditLater({
      action: 'other',
      entity: 'inventory-variants-assistant',
      entityId: input.variantId || input.barcode,
      summary: 'پرسش از دستیار تنوع محصولات',
      actor: actorFromUser(user),
      metadata: {
        message: input.message,
        reply,
        variantId: input.variantId,
        barcode: input.barcode,
        provider,
      },
      ...requestContext(request),
    });
    return NextResponse.json({ ok: true, reply });
  } catch (error) {
    const status = Number((error as { status?: unknown })?.status);
    const rawMessage = error instanceof Error ? error.message : '';
    const providerUnavailable =
      /ECONNREFUSED|127\.0\.0\.1:11434|connect timeout|socket hang up/i.test(rawMessage);
    return NextResponse.json(
      {
        error: providerUnavailable
          ? 'اتصال به DeepSeek برقرار نشد یا زمان پاسخ تمام شد. تنظیمات کلید و دسترسی شبکهٔ DeepSeek را بررسی کنید.'
          : rawMessage || 'خطا در دستیار تنوع محصولات',
        code: providerUnavailable ? 'assistant_provider_unavailable' : 'assistant_request_failed',
      },
      {
        status: providerUnavailable ? 503 : Number.isFinite(status) && status >= 400 ? status : 400,
      },
    );
  }
}
