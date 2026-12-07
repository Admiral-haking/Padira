'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { requestJson, readableApiError } from '@/utils/axios-request';
import type { Campaign } from './sms-campaign-history';
import {
  CAMPAIGN_PRESETS,
  LOAD_FAILED,
  MAX_CAMPAIGN_MESSAGE_LENGTH,
  SEND_FAILED,
  type CampaignFeedback,
  type CampaignPreview,
} from './sms-campaign-config';

/**
 * State and API calls behind the campaign panel.
 *
 * The audience is a segment rather than a hand-picked list, and the recipient
 * count is fetched BEFORE sending because a campaign is a spend that cannot be
 * undone once the provider has accepted it.
 */
export function useSmsCampaign() {
  const [segments, setSegments] = useState<Record<string, string>>({});
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [segment, setSegment] = useState('all');
  const [recencyDays, setRecencyDays] = useState(30);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [presetId, setPresetId] = useState('');
  const [offerCode, setOfferCode] = useState('');
  const [link, setLink] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [preview, setPreview] = useState<CampaignPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [singleOpen, setSingleOpen] = useState(false);
  const [singlePhone, setSinglePhone] = useState('');
  const [singleOrder, setSingleOrder] = useState('');
  const [singleMessage, setSingleMessage] = useState('');
  const [feedback, setFeedback] = useState<CampaignFeedback | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ segment, recencyDays: String(recencyDays) });
      const response = await requestJson<{
        data: {
          campaigns: Campaign[];
          preview: CampaignPreview | null;
          segments: Record<string, string>;
        };
      }>(`/api/admin/kiosk/campaigns?${query}`);
      // `requestJson` resolves for 4xx/5xx as well, so a rejection arrives as
      // data. Without this the next line destructures `undefined` and the real
      // reason is lost behind a generic TypeError.
      if (response.error) {
        setFeedback({ tone: 'error', text: readableApiError(response.error, LOAD_FAILED)! });
        return;
      }
      setSegments(response.data.segments ?? {});
      setCampaigns(response.data.campaigns ?? []);
      setPreview(response.data.preview);
    } catch {
      setFeedback({ tone: 'error', text: LOAD_FAILED });
    } finally {
      setLoading(false);
    }
  }, [segment, recencyDays]);

  useEffect(() => {
    void load();
  }, [load]);

  const canSend = useMemo(
    () =>
      !sending &&
      title.trim().length > 0 &&
      message.trim().length > 0 &&
      message.trim().length <= MAX_CAMPAIGN_MESSAGE_LENGTH &&
      (preview?.recipientCount ?? 0) > 0 &&
      !preview?.exceedsLimit,
    [sending, title, message, preview],
  );

  const handleSend = async () => {
    if (!canSend) return;
    setSending(true);
    setFeedback(null);
    try {
      const result = await requestJson<{ data: { sentCount: number; failedCount: number } }>(
        '/api/admin/kiosk/campaigns',
        {
          method: 'POST',
          body: JSON.stringify({
            title,
            message,
            segment,
            recencyDays,
            offerCode,
            link,
            scheduledAt: scheduledAt || undefined,
          }),
        },
      );
      // A campaign is a spend, so a refusal must say why — "audience too large",
      // "message too long" — instead of a bare failure.
      if (result.error || !result.data) {
        setFeedback({ tone: 'error', text: readableApiError(result.error, SEND_FAILED)! });
        return;
      }
      const { sentCount, failedCount } = result.data;
      setFeedback({
        tone: failedCount > 0 ? 'error' : 'success',
        // Partial success is reported as such rather than a flat "done".
        text:
          failedCount > 0
            ? `${sentCount.toLocaleString('fa-IR')} پیامک ارسال شد، ${failedCount.toLocaleString('fa-IR')} مورد ناموفق بود.`
            : `${sentCount.toLocaleString('fa-IR')} پیامک با موفقیت ارسال شد.`,
      });
      setTitle('');
      setMessage('');
      await load();
    } catch (error) {
      setFeedback({ tone: 'error', text: error instanceof Error ? error.message : SEND_FAILED });
    } finally {
      setSending(false);
    }
  };

  const applyPreset = (nextId: string) => {
    setPresetId(nextId);
    const preset = CAMPAIGN_PRESETS.find((item) => item.id === nextId);
    if (!preset) return;
    setTitle(preset.subject);
    setMessage(preset.message);
  };

  const cancelCampaign = async (campaign: Campaign) => {
    if (!window.confirm(`کمپین «${campaign.title}» لغو شود؟`)) return;
    const response = await requestJson<{ data?: Campaign }>(
      `/api/admin/kiosk/campaigns?id=${encodeURIComponent(campaign._id)}`,
      { method: 'DELETE' },
    );
    if (response.error) {
      setFeedback({
        tone: 'error',
        text: readableApiError(response.error, 'لغو کمپین ناموفق بود.')!,
      });
    } else {
      setFeedback({ tone: 'success', text: 'کمپین زمان‌بندی‌شده لغو شد.' });
      await load();
    }
  };

  const sendSingle = async () => {
    setSending(true);
    const response = await requestJson<{ error?: string; data?: { sent?: number } }>(
      '/api/admin/sms/send',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: singlePhone,
          orderNumber: singleOrder,
          message: singleMessage,
        }),
      },
    );
    setSending(false);
    if (response.error) {
      setFeedback({ tone: 'error', text: response.error });
      return;
    }
    setSingleOpen(false);
    setSinglePhone('');
    setSingleOrder('');
    setSingleMessage('');
    setFeedback({ tone: 'success', text: 'پیامک تکی ارسال شد.' });
  };

  return {
    segments,
    campaigns,
    segment,
    setSegment,
    recencyDays,
    setRecencyDays,
    title,
    setTitle,
    message,
    setMessage,
    presetId,
    offerCode,
    setOfferCode,
    link,
    setLink,
    scheduledAt,
    setScheduledAt,
    preview,
    loading,
    sending,
    feedback,
    canSend,
    singleOpen,
    setSingleOpen,
    singlePhone,
    setSinglePhone,
    singleOrder,
    setSingleOrder,
    singleMessage,
    setSingleMessage,
    applyPreset,
    handleSend,
    cancelCampaign,
    sendSingle,
  };
}
