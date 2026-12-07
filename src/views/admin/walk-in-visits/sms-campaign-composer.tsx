'use client';

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CampaignRoundedIcon from '@mui/icons-material/CampaignRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';

import {
  CAMPAIGN_PRESETS,
  MAX_CAMPAIGN_MESSAGE_LENGTH,
  type CampaignFeedback,
  type CampaignPreview,
} from './sms-campaign-config';

type Props = {
  segments: Record<string, string>;
  segment: string;
  setSegment: (value: string) => void;
  recencyDays: number;
  setRecencyDays: (value: number) => void;
  scheduledAt: string;
  setScheduledAt: (value: string) => void;
  preview: CampaignPreview | null;
  loading: boolean;
  presetId: string;
  applyPreset: (presetId: string) => void;
  title: string;
  setTitle: (value: string) => void;
  message: string;
  setMessage: (value: string) => void;
  offerCode: string;
  setOfferCode: (value: string) => void;
  link: string;
  setLink: (value: string) => void;
  feedback: CampaignFeedback | null;
  sending: boolean;
  canSend: boolean;
  onSend: () => void;
  onOpenSingle: () => void;
};

/** Compose form for one campaign: audience, schedule, template and body. */
export default function SmsCampaignComposer({
  segments,
  segment,
  setSegment,
  recencyDays,
  setRecencyDays,
  scheduledAt,
  setScheduledAt,
  preview,
  loading,
  presetId,
  applyPreset,
  title,
  setTitle,
  message,
  setMessage,
  offerCode,
  setOfferCode,
  link,
  setLink,
  feedback,
  sending,
  canSend,
  onSend,
  onOpenSingle,
}: Props) {
  const needsRecency = segment === 'recent' || segment === 'lapsed';
  const tooLong = message.trim().length > MAX_CAMPAIGN_MESSAGE_LENGTH;

  return (
    <Paper elevation={0} sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: 2, boxShadow: 1 }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 2 }}>
        <CampaignRoundedIcon color="secondary" />
        <Typography variant="h6" fontWeight={900}>
          پنل پیامکی
        </Typography>
        <Button size="small" variant="outlined" onClick={onOpenSingle}>
          ارسال تکی / سفارش
        </Button>
      </Stack>

      <Stack gap={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
          <TextField
            select
            label="مخاطبان"
            value={segment}
            onChange={(event) => setSegment(event.target.value)}
            fullWidth
          >
            {Object.entries(segments).map(([value, label]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>

          {needsRecency && (
            <TextField
              label="بازهٔ زمانی (روز)"
              type="number"
              value={recencyDays}
              onChange={(event) => setRecencyDays(Math.max(1, Number(event.target.value) || 1))}
              sx={{ width: { xs: '100%', sm: 200 } }}
            />
          )}
        </Stack>

        <TextField
          label="زمان ارسال (اختیاری)"
          type="datetime-local"
          value={scheduledAt}
          onChange={(event) => setScheduledAt(event.target.value)}
          InputLabelProps={{ shrink: true }}
          helperText="در صورت انتخاب زمان آینده، کمپین در صف worker قرار می‌گیرد."
        />

        <Box>
          {loading ? (
            <CircularProgress size={18} />
          ) : (
            <Chip
              color={preview?.exceedsLimit ? 'error' : 'default'}
              label={
                preview
                  ? `${preview.recipientCount.toLocaleString('fa-IR')} شماره در این دسته`
                  : 'دسته‌ای انتخاب نشده'
              }
            />
          )}
          {preview?.exceedsLimit && (
            <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.75 }}>
              این دسته از سقف {preview.limit.toLocaleString('fa-IR')} شماره در هر کمپین بیشتر است.
              بازهٔ زمانی را محدودتر کنید.
            </Typography>
          )}
        </Box>

        <TextField
          select
          label="قالب آماده"
          value={presetId}
          onChange={(event) => applyPreset(event.target.value)}
          fullWidth
          helperText="متن قالب قابل ویرایش است؛ {brand} با نام فروشگاه فعال جایگزین می‌شود."
        >
          <MenuItem value="">متن جدید</MenuItem>
          {CAMPAIGN_PRESETS.map((preset) => (
            <MenuItem key={preset.id} value={preset.id}>
              {preset.title}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          label="عنوان کمپین (فقط برای گزارش داخلی)"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="مثلاً: جشنوارهٔ نوروز"
          fullWidth
        />

        <TextField
          label="متن پیامک تبلیغاتی / اطلاع‌رسانی"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          multiline
          minRows={4}
          fullWidth
          error={tooLong}
          helperText={`${message.trim().length}/${MAX_CAMPAIGN_MESSAGE_LENGTH} کاراکتر — متغیرهای {brand}، {offerCode} و {link} قابل استفاده‌اند.`}
        />

        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
          <TextField
            label="کد تخفیف کمپین"
            value={offerCode}
            onChange={(event) => setOfferCode(event.target.value.toUpperCase())}
            fullWidth
          />
          <TextField
            label="لینک محصول یا دسته"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            fullWidth
            inputProps={{ dir: 'ltr' }}
          />
        </Stack>

        {feedback && <Alert severity={feedback.tone}>{feedback.text}</Alert>}

        <Button
          variant="contained"
          color="secondary"
          size="large"
          onClick={onSend}
          disabled={!canSend}
          startIcon={sending ? <CircularProgress size={18} color="inherit" /> : <SendRoundedIcon />}
          sx={{ alignSelf: 'flex-start' }}
        >
          {sending ? 'در حال ثبت…' : scheduledAt ? 'زمان‌بندی کمپین' : 'ارسال کمپین'}
        </Button>
      </Stack>
    </Paper>
  );
}
