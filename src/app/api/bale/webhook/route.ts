import { NextRequest, NextResponse } from 'next/server';
import {
  answerBaleCallbackQuery,
  buildBaleAdminHelpMessage,
  buildBaleDeployStatusMessage,
  buildBaleRestartStatusMessage,
  buildBaleRuntimeStatusMessage,
  buildBaleSystemReportMessage,
  buildBaleLiveNetworkReportMessage,
  buildBaleMarketplaceHealthMessage,
  buildBaleAdminMenuMarkup,
  buildBaleAdminDashboardMessage,
  buildBaleReleaseReportMessage,
  buildBaleVersionListMessage,
  demoteBaleAdminChat,
  buildBaleGitHubStatusMessage,
  buildBaleOperationalMetricsMessage,
  buildBaleServiceHealthMessage,
  buildBaleRecentFailuresMessage,
  buildBaleRecentOrdersMessage,
  buildBaleLowStockReportMessage,
  getBaleConfig,
  getBaleDeployRefs,
  getBaleMaintenanceMode,
  removeBaleAdminChat,
  registerBaleAdminChat,
  startBaleMainDeploy,
  startBaleAppRestart,
  setBaleMaintenanceMode,
  sendBaleDailySummaryNow,
  sendBaleTextToChat,
  setBaleMessageTemplate,
} from '@/lib/bale';

const maintenanceConfirmations = new Map<string, { enabled: boolean; expiresAt: number }>();
const deployConfirmations = new Map<string, { ref: string; expiresAt: number }>();
const restartConfirmations = new Map<string, { expiresAt: number }>();
import {
  enqueueStandaloneSyncJob,
  resumeStandaloneSyncWorker,
} from '@/services/sync/worker-control-client';
import { updateInvoiceProgress } from '@/services/orders/invoiceService';

type BaleUpdate = {
  message?: {
    text?: string;
    chat?: { id?: number | string };
    from?: { first_name?: string; last_name?: string; username?: string };
  };
  callback_query?: {
    id?: string;
    data?: string;
    from?: { id?: number | string };
    message?: { chat?: { id?: number | string } };
  };
};

function asChatId(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return typeof value === 'string' ? value.trim() : '';
}

export async function POST(request: NextRequest) {
  const update = (await request.json().catch(() => ({}))) as BaleUpdate;
  let config;
  try {
    config = await getBaleConfig();
  } catch (error) {
    console.error('[bale.webhook] config load failed', error);
    return NextResponse.json({ ok: true });
  }

  if (update.callback_query) {
    await handleCallback(update.callback_query, [
      ...new Set([...config.adminChatIds, ...config.seniorAdminChatIds]),
    ]);
    return NextResponse.json({ ok: true });
  }

  const chatId = asChatId(update.message?.chat?.id);
  const text = update.message?.text?.trim() ?? '';
  if (!chatId || !text.startsWith('/')) {
    return NextResponse.json({ ok: true });
  }

  try {
    await handleCommand(chatId, text, config);
  } catch (error) {
    console.error('[bale.webhook] command failed', {
      chatId,
      command: text.split(/\s+/)[0],
      error,
    });
    try {
      if (chatId && config.token) {
        await sendBaleTextToChat(
          chatId,
          'اجرای دستور با خطای داخلی روبه‌رو شد. خطا در لاگ ثبت شد؛ دوباره تلاش کنید.',
        );
      }
    } catch (replyError) {
      console.error('[bale.webhook] error reply failed', { chatId, error: replyError });
    }
  }

  return NextResponse.json({ ok: true });
}

async function handleCommand(
  chatId: string,
  text: string,
  config: Awaited<ReturnType<typeof getBaleConfig>>,
) {
  const command = (text.split(/\s+/)[0] ?? '').split('@')[0].toLowerCase();
  const isSeniorAdmin = config.seniorAdminChatIds.includes(chatId);
  const isAdmin = config.adminChatIds.includes(chatId) || isSeniorAdmin;

  if (command === '/start') {
    if (config.autoRegisterAdmins) {
      const added = await registerBaleAdminChat(chatId);
      await sendBaleTextToChat(
        chatId,
        added
          ? `چت‌آی‌دی ${chatId} به ادمین‌های بله اضافه شد.\n\n${buildBaleAdminHelpMessage()}`
          : `این چت‌آی‌دی قبلا ثبت شده است: ${chatId}\n\n${buildBaleAdminHelpMessage()}`,
      );
      return;
    }
    await sendBaleTextToChat(
      chatId,
      `چت‌آی‌دی شما: ${chatId}\nبرای دریافت اعلان‌ها، این مقدار را در تنظیمات سایت وارد کنید.\n\n${buildBaleAdminHelpMessage()}`,
    );
    return;
  }

  if (command === '/help') {
    await sendBaleTextToChat(chatId, buildBaleAdminHelpMessage());
    return;
  }

  if (command === '/chatid') {
    await sendBaleTextToChat(chatId, `چت‌آی‌دی این گفتگو: ${chatId}`);
    return;
  }

  if (!isAdmin) {
    await sendBaleTextToChat(chatId, 'شما در لیست ادمین‌های بله ثبت نشده‌اید.');
    return;
  }

  if (command === '/admin') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'مدیریت نقش‌های بله فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    const [, rawAction, target] = text.split(/\s+/);
    const action = rawAction?.toLowerCase();
    if (action === 'list') {
      await sendBaleTextToChat(
        chatId,
        [
          'ادمین‌های بله',
          '',
          `ارشد: ${config.seniorAdminChatIds.length ? config.seniorAdminChatIds.join('، ') : 'ثبت نشده'}`,
          `عادی: ${config.adminChatIds.filter((id) => !config.seniorAdminChatIds.includes(id)).join('، ') || 'ثبت نشده'}`,
        ].join('\n'),
      );
      return;
    }
    if (action === 'senior' && /^-?\d+$/.test(target || '')) {
      const changed = await registerBaleAdminChat(target, 'senior');
      await sendBaleTextToChat(
        chatId,
        `${changed ? 'نقش ادمین ارشد ثبت شد' : 'این chat ID از قبل ادمین ارشد بود'}: ${target}`,
      );
      return;
    }
    if ((action === 'admin' || action === 'remove') && /^-?\d+$/.test(target || '')) {
      if (target === chatId) {
        await sendBaleTextToChat(
          chatId,
          'برای جلوگیری از قفل‌شدن مدیریت، تغییر نقش خودتان از داخل بله مجاز نیست.',
        );
        return;
      }
      if (action === 'admin') {
        if (config.seniorAdminChatIds.length <= 1 && config.seniorAdminChatIds.includes(target)) {
          await sendBaleTextToChat(
            chatId,
            'آخرین ادمین ارشد قابل تنزل نیست. ابتدا ادمین ارشد دیگری تعیین کنید.',
          );
          return;
        }
        const changed = await demoteBaleAdminChat(target);
        await sendBaleTextToChat(
          chatId,
          changed
            ? `نقش ${target} به ادمین عادی تنزل یافت.`
            : `این chat ID ادمین ارشد نیست: ${target}`,
        );
        return;
      }
      if (config.seniorAdminChatIds.length <= 1 && config.seniorAdminChatIds.includes(target)) {
        await sendBaleTextToChat(
          chatId,
          'آخرین ادمین ارشد قابل حذف نیست. ابتدا ادمین ارشد دیگری تعیین کنید.',
        );
        return;
      }
      const removed = await removeBaleAdminChat(target);
      await sendBaleTextToChat(
        chatId,
        removed ? `دسترسی بله برای ${target} حذف شد.` : `این chat ID ادمین ثبت‌شده نیست: ${target}`,
      );
      return;
    }
    await sendBaleTextToChat(
      chatId,
      'استفاده: /admin senior <chatId>، /admin admin <chatId>، /admin remove <chatId> یا /admin list',
    );
    return;
  }

  if (command === '/template') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'مدیریت قالب پیام فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    const [, rawAction, ...parts] = text.split(/\s+/);
    const action = rawAction?.toLowerCase();
    if (action === 'set') {
      const template = parts.join(' ').trim();
      if (template.length > 1000) {
        await sendBaleTextToChat(chatId, 'قالب پیام حداکثر ۱۰۰۰ نویسه باشد.');
        return;
      }
      await setBaleMessageTemplate(template);
      await sendBaleTextToChat(
        chatId,
        'قالب پیام ذخیره شد. متغیرهای مجاز: {{message}}، {{date}}، {{site}}',
      );
      return;
    }
    await sendBaleTextToChat(
      chatId,
      `قالب فعلی:\n${config.messageTemplate || '(بدون قالب؛ متن اصلی ارسال می‌شود)'}\n\nبرای تغییر: /template set {{message}}`,
    );
    return;
  }

  if (command === '/status') {
    await sendBaleTextToChat(chatId, await buildBaleRuntimeStatusMessage());
    return;
  }

  if (command === '/dashboard') {
    await sendBaleTextToChat(chatId, await buildBaleAdminDashboardMessage());
    return;
  }

  if (command === '/maintenance' || command === '/site') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'کنترل نگهداشت فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    const action = text.split(/\s+/)[1]?.toLowerCase();
    if (action === 'confirm-on' || action === 'confirm-off') {
      const enabled = action === 'confirm-on';
      const pending = maintenanceConfirmations.get(chatId);
      if (!pending || pending.enabled !== enabled || pending.expiresAt < Date.now()) {
        await sendBaleTextToChat(
          chatId,
          'درخواست منقضی شده است؛ ابتدا /maintenance on یا /maintenance off را بفرستید.',
        );
        return;
      }
      await setBaleMaintenanceMode(enabled);
      maintenanceConfirmations.delete(chatId);
      await sendBaleTextToChat(
        chatId,
        `صفحهٔ نگهداشت ${enabled ? 'فعال' : 'غیرفعال'} شد. پنل مدیریت و API سلامت همچنان در دسترس هستند.`,
      );
      return;
    }
    if (action === 'on' || action === 'off') {
      const enabled = action === 'on';
      maintenanceConfirmations.set(chatId, { enabled, expiresAt: Date.now() + 120_000 });
      await sendBaleTextToChat(
        chatId,
        `وضعیت فعلی: ${(await getBaleMaintenanceMode()) ? 'فعال' : 'غیرفعال'}\nبرای تأیید تغییر، همین حالا /maintenance confirm-${enabled ? 'on' : 'off'} را بفرستید.`,
      );
      return;
    }
    await sendBaleTextToChat(
      chatId,
      `صفحهٔ نگهداشت اکنون ${(await getBaleMaintenanceMode()) ? 'فعال' : 'غیرفعال'} است.\nاستفاده: /maintenance on یا /maintenance off`,
    );
    return;
  }

  if (command === '/versions') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'فهرست نسخه‌ها فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    await sendBaleTextToChat(chatId, await buildBaleVersionListMessage());
    return;
  }

  if (command === '/deploy' || command === '/deploy-status') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'انتشار نسخه فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    if (command === '/deploy-status') {
      await sendBaleTextToChat(chatId, buildBaleDeployStatusMessage());
      return;
    }
    const action = text.split(/\s+/)[1]?.toLowerCase();
    if (action === 'confirm') {
      const pending = deployConfirmations.get(chatId);
      if (!pending || pending.expiresAt < Date.now()) {
        await sendBaleTextToChat(chatId, 'درخواست انتشار منقضی شده است؛ ابتدا /deploy را بفرستید.');
        return;
      }
      deployConfirmations.delete(chatId);
      try {
        const status = startBaleMainDeploy(pending.ref);
        await sendBaleTextToChat(
          chatId,
          `انتشار نسخه ${pending.ref} در پس‌زمینه شروع شد.\nPID: ${status.pid ?? 'نامشخص'}\nبرای پیگیری /deploy-status را بفرستید.`,
        );
      } catch (error) {
        await sendBaleTextToChat(
          chatId,
          `شروع انتشار ناموفق بود: ${error instanceof Error ? error.message : 'خطای نامشخص'}`,
        );
      }
      return;
    }
    const ref = action || 'main';
    const allowedRefs = getBaleDeployRefs();
    if (!allowedRefs.includes(ref)) {
      await sendBaleTextToChat(
        chatId,
        `این نسخه مجاز نیست. نسخه‌های مجاز: ${allowedRefs.join('، ')}`,
      );
      return;
    }
    deployConfirmations.set(chatId, { ref, expiresAt: Date.now() + 120_000 });
    await sendBaleTextToChat(
      chatId,
      `انتشار نسخه ${ref} فقط با build/restart انجام می‌شود. برای تأیید، ظرف ۱۲۰ ثانیه /deploy confirm را بفرستید.`,
    );
    return;
  }

  if (command === '/restart' || command === '/restart-status') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'ریست اپ فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    if (command === '/restart-status') {
      await sendBaleTextToChat(chatId, buildBaleRestartStatusMessage());
      return;
    }
    const action = text.split(/\s+/)[1]?.toLowerCase();
    if (action === 'confirm') {
      const pending = restartConfirmations.get(chatId);
      if (!pending || pending.expiresAt < Date.now()) {
        await sendBaleTextToChat(chatId, 'درخواست ریست منقضی شده است؛ ابتدا /restart را بفرستید.');
        return;
      }
      restartConfirmations.delete(chatId);
      try {
        startBaleAppRestart();
        await sendBaleTextToChat(
          chatId,
          'ریست app و app-2 پادیرا در پس‌زمینه شروع شد. برای پیگیری /restart-status را بفرستید.',
        );
      } catch (error) {
        await sendBaleTextToChat(
          chatId,
          `شروع ریست ناموفق بود: ${error instanceof Error ? error.message : 'خطای نامشخص'}`,
        );
      }
      return;
    }
    restartConfirmations.set(chatId, { expiresAt: Date.now() + 120_000 });
    await sendBaleTextToChat(
      chatId,
      'این عملیات فقط app و app-2 پادیرا را restart می‌کند. برای تأیید، ظرف ۱۲۰ ثانیه /restart confirm را بفرستید.',
    );
    return;
  }

  if (command === '/system') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'گزارش سیستم فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    await sendBaleTextToChat(chatId, buildBaleSystemReportMessage());
    return;
  }

  if (command === '/network') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'گزارش شبکه فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    await sendBaleTextToChat(chatId, await buildBaleLiveNetworkReportMessage());
    return;
  }

  if (command === '/release') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'گزارش انتشار فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    await sendBaleTextToChat(chatId, buildBaleReleaseReportMessage());
    return;
  }

  if (command === '/github') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'گزارش GitHub فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    await sendBaleTextToChat(chatId, await buildBaleGitHubStatusMessage());
    return;
  }

  if (command === '/metrics') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'شاخص‌های عملیاتی فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    await sendBaleTextToChat(chatId, await buildBaleOperationalMetricsMessage());
    return;
  }

  if (command === '/services') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'وضعیت سرویس‌ها فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    await sendBaleTextToChat(chatId, await buildBaleServiceHealthMessage());
    return;
  }

  const syncCommands = {
    '/sync-stock': 'stock-from-services',
    '/sync-push': 'stock-to-services',
    '/sync-orders': 'orders-from-services',
  } as const;
  if (command in syncCommands || command === '/sync-resume') {
    if (!isSeniorAdmin) {
      await sendBaleTextToChat(chatId, 'عملیات sync فقط برای ادمین ارشد در دسترس است.');
      return;
    }
    try {
      if (command === '/sync-resume') {
        const result = await resumeStandaloneSyncWorker();
        await sendBaleTextToChat(
          chatId,
          `worker با موفقیت بررسی شد.\nوضعیت توقف: ${result.paused ? 'متوقف' : 'فعال'}`,
        );
        return;
      }
      const type = syncCommands[command as keyof typeof syncCommands];
      const result = await enqueueStandaloneSyncJob(type);
      await sendBaleTextToChat(
        chatId,
        `job همگام‌سازی ثبت شد.\nشناسه: ${result.data._id}\nوضعیت: ${result.data.status}`,
      );
    } catch (error) {
      await sendBaleTextToChat(
        chatId,
        `ثبت job همگام‌سازی ناموفق بود.\n${error instanceof Error ? error.message : 'خطای نامشخص'}`,
      );
    }
    return;
  }

  if (command === '/summary') {
    await sendBaleDailySummaryNow();
    await sendBaleTextToChat(chatId, 'خلاصه فروش امروز ارسال شد.');
    return;
  }

  if (command === '/orders') {
    await sendBaleTextToChat(chatId, await buildBaleRecentOrdersMessage());
    return;
  }

  if (command === '/failures') {
    await sendBaleTextToChat(chatId, await buildBaleRecentFailuresMessage());
    return;
  }

  if (command === '/lowstock') {
    await sendBaleTextToChat(chatId, await buildBaleLowStockReportMessage());
    return;
  }

  if (command === '/health') {
    await sendBaleTextToChat(chatId, await buildBaleMarketplaceHealthMessage());
    return;
  }

  if (command === '/logs') {
    await sendBaleTextToChat(chatId, await buildBaleRecentFailuresMessage());
    return;
  }

  if (command === '/menu') {
    await sendBaleTextToChat(
      chatId,
      'منوی خدمات ربات بله\n\n' + buildBaleAdminHelpMessage(),
      buildBaleAdminMenuMarkup(),
    );
    return;
  }

  if (command === '/senior') {
    await sendBaleTextToChat(
      chatId,
      isSeniorAdmin
        ? 'دسترسی ارشد فعال است. گزارش‌های مدیریتی از /status، /health، /orders، /failures و /lowstock در دسترس است. عملیات مخرب یا اجرای فرمان خام از ربات مجاز نیست.'
        : 'این چت دسترسی ادمین ارشد ندارد.',
    );
    return;
  }

  await sendBaleTextToChat(chatId, 'دستور شناخته نشد.\n\n' + buildBaleAdminHelpMessage());
}

async function handleCallback(
  callback: NonNullable<BaleUpdate['callback_query']>,
  adminChatIds: string[],
) {
  const callbackId = callback.id ?? '';
  const chatId = asChatId(callback.message?.chat?.id ?? callback.from?.id);
  if (!adminChatIds.includes(chatId)) {
    if (callbackId) await answerBaleCallbackQuery(callbackId, 'شما مجوز این عملیات را ندارید.');
    return;
  }

  const data = callback.data ?? '';
  const match = /^invoice_progress:([a-f0-9]{24}):(in-progress)$/.exec(data);
  if (!match) {
    if (callbackId) await answerBaleCallbackQuery(callbackId, 'دستور ناشناخته است.');
    return;
  }

  const result = await updateInvoiceProgress(match[1], 'in-progress');
  if (callbackId) {
    await answerBaleCallbackQuery(
      callbackId,
      result.ok ? 'مرحله سفارش به شروع پردازش تغییر کرد.' : `خطا: ${result.reason}`,
    );
  }
}
