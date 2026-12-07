import { Types } from 'mongoose';

import SmsCampaignModel, { type SmsCampaignSchema } from '@/models/crm/SmsCampaign';
import { connectMongoose } from '@/lib/mongoose';
import { renderSmsMessage, sendBulkSms } from '@/lib/sms';
import { currentSiteKey } from '@/services/settings/siteScope';
import { logErrorLater } from '@/observability/error-log';
import { loadSiteInfo } from '@/lib/cache';
import { DEFAULT_RECENCY_DAYS } from './walk-in-segments';
import {
  collectSmsAudiencePhones,
  countSmsAudience,
  type SmsAudienceSegment,
} from './sms-audiences';

/** Hard ceiling on one campaign. A miscount here is money, not just rows. */
export const MAX_CAMPAIGN_RECIPIENTS = 5000;
export const MAX_CAMPAIGN_MESSAGE_LENGTH = 500;

export type CampaignPreview = {
  segment: SmsAudienceSegment;
  recencyDays: number;
  recipientCount: number;
  /** True when the audience is larger than one campaign may send. */
  exceedsLimit: boolean;
  limit: number;
};

/** What a campaign WOULD reach, so the operator sees the size before spending. */
export async function previewCampaign(
  segment: SmsAudienceSegment,
  recencyDays = DEFAULT_RECENCY_DAYS,
): Promise<CampaignPreview> {
  const recipientCount = await countSmsAudience(segment, { recencyDays });
  return {
    segment,
    recencyDays,
    recipientCount,
    exceedsLimit: recipientCount > MAX_CAMPAIGN_RECIPIENTS,
    limit: MAX_CAMPAIGN_RECIPIENTS,
  };
}

export type SendCampaignInput = {
  title: string;
  message: string;
  segment: SmsAudienceSegment;
  recencyDays?: number;
  createdByUserId?: string;
  offerCode?: string;
  link?: string;
  tag?: string;
  scheduledAt?: Date;
};

/**
 * Resolve the audience, send, and record the outcome.
 *
 * The campaign row is written BEFORE the provider is called and updated after,
 * so a crash mid-send leaves a `sending` record to investigate rather than no
 * trace of a spend that already happened.
 */
export async function sendCampaign(input: SendCampaignInput): Promise<SmsCampaignSchema> {
  await connectMongoose();

  const title = input.title.trim();
  const rawMessage = input.message.trim();
  if (!title) throw new Error('عنوان کمپین الزامی است.');
  if (!rawMessage) throw new Error('متن پیامک الزامی است.');
  if (rawMessage.length > MAX_CAMPAIGN_MESSAGE_LENGTH) {
    throw new Error(`متن کمپین نباید بیش از ${MAX_CAMPAIGN_MESSAGE_LENGTH} کاراکتر باشد.`);
  }
  const link = String(input.link ?? '').trim();
  if (link && !/^https:\/\/[^\s]+$/i.test(link)) {
    throw new Error('لینک کمپین باید با https:// شروع شود.');
  }
  const offerCode = String(input.offerCode ?? '')
    .trim()
    .toUpperCase();
  if (offerCode && !/^[A-Z0-9-]{3,40}$/.test(offerCode)) {
    throw new Error('کد تخفیف فقط باید شامل حروف انگلیسی، عدد و خط تیره باشد.');
  }

  // Promotional text may use the one safe global variable. Recipient-specific
  // fields are intentionally not interpolated in bulk campaigns: they require
  // a separately consented customer-data workflow and must never leak data from
  // one customer record into another recipient's SMS.
  const siteInfo = await loadSiteInfo().catch(() => null);
  const message = renderSmsMessage(rawMessage, {
    brand: siteInfo?.appName?.trim() || process.env.NEXT_PUBLIC_SITE_NAME?.trim() || 'پادیرا',
    offerCode,
    link,
  });
  if (!message) throw new Error('متن پیامک پس از جایگذاری متغیرها خالی است.');

  // A same-audience, same-message retry within ten minutes usually means a
  // double click or network retry. Refuse it before it spends SMS credit.
  const duplicateSince = new Date(Date.now() - 10 * 60_000);
  const duplicate = await SmsCampaignModel.exists({
    siteKey: currentSiteKey(),
    segment: input.segment,
    message,
    status: { $in: ['sending', 'completed'] },
    createdAt: { $gte: duplicateSince },
  });
  if (duplicate) throw new Error('کمپین مشابه در ۱۰ دقیقهٔ گذشته ارسال شده است.');

  const recencyDays = input.recencyDays ?? DEFAULT_RECENCY_DAYS;
  const phones = await collectSmsAudiencePhones(input.segment, {
    recencyDays,
    limit: MAX_CAMPAIGN_RECIPIENTS,
  });

  if (phones.length === 0) {
    throw new Error('هیچ شماره‌ای در این دسته وجود ندارد.');
  }

  const campaign = await SmsCampaignModel.create({
    title,
    message,
    segment: input.segment,
    recencyDays,
    siteKey: currentSiteKey(),
    status: input.scheduledAt && input.scheduledAt.getTime() > Date.now() ? 'scheduled' : 'sending',
    recipientCount: phones.length,
    sentCount: 0,
    failedCount: 0,
    ...(input.createdByUserId && Types.ObjectId.isValid(input.createdByUserId)
      ? { createdByUserId: new Types.ObjectId(input.createdByUserId) }
      : {}),
    startedAt: new Date(),
    ...(input.scheduledAt && input.scheduledAt.getTime() > Date.now()
      ? { scheduledAt: input.scheduledAt }
      : {}),
  });

  if (campaign.status === 'scheduled') return campaign.toObject();

  try {
    const result = await sendBulkSms(phones, message, `campaign-${campaign._id}`);
    campaign.sentCount = result.sent;
    campaign.failedCount = result.failed;
    // Anything delivered at all is a completed campaign with a failure count —
    // only a total loss is a failure, otherwise the history would misreport a
    // mostly-successful send as if nothing went out.
    campaign.status = result.sent > 0 ? 'completed' : 'failed';
    if (result.sent === 0) campaign.error = 'ارسال به هیچ شماره‌ای موفق نبود.';
    campaign.finishedAt = new Date();
    await campaign.save();
  } catch (error) {
    campaign.status = 'failed';
    campaign.error = error instanceof Error ? error.message : 'ارسال ناموفق بود.';
    campaign.finishedAt = new Date();
    await campaign.save();
    logErrorLater({
      category: 'system',
      source: 'crm.sms-campaign',
      error,
      metadata: { campaignId: String(campaign._id), segment: input.segment },
    });
    throw error;
  }

  return campaign.toObject();
}

/** Worker entry point for campaigns approved earlier by an operator. */
export async function runDueSmsCampaigns(limit = 5): Promise<number> {
  await connectMongoose();
  const due = await SmsCampaignModel.find({
    siteKey: currentSiteKey(),
    status: 'scheduled',
    scheduledAt: { $lte: new Date() },
  })
    .sort({ scheduledAt: 1 })
    .limit(Math.max(1, Math.min(limit, 20)))
    .exec();
  let processed = 0;
  for (const campaign of due) {
    campaign.status = 'sending';
    campaign.startedAt = new Date();
    await campaign.save();
    try {
      const phones = await collectSmsAudiencePhones(campaign.segment as SmsAudienceSegment, {
        recencyDays: campaign.recencyDays,
        limit: MAX_CAMPAIGN_RECIPIENTS,
      });
      const result = await sendBulkSms(phones, campaign.message, `campaign-${campaign._id}`);
      campaign.recipientCount = phones.length;
      campaign.sentCount = result.sent;
      campaign.failedCount = result.failed;
      campaign.status = result.sent > 0 ? 'completed' : 'failed';
      campaign.finishedAt = new Date();
      await campaign.save();
      processed += 1;
    } catch (error) {
      campaign.status = 'failed';
      campaign.error = error instanceof Error ? error.message : 'ارسال زمان‌بندی‌شده ناموفق بود.';
      campaign.finishedAt = new Date();
      await campaign.save();
    }
  }
  return processed;
}

/** Newest campaigns for this store, for the history table. */
export async function listCampaigns(limit = 30): Promise<SmsCampaignSchema[]> {
  await connectMongoose();
  return SmsCampaignModel.find({ siteKey: currentSiteKey() })
    .sort({ createdAt: -1 })
    .limit(Math.max(1, Math.min(Math.floor(limit), 200)))
    .lean<SmsCampaignSchema[]>()
    .exec();
}
