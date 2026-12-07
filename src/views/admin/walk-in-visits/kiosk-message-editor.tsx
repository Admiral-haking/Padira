'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SmsRoundedIcon from '@mui/icons-material/SmsRounded';

import { requestJson, readableApiError } from '@/utils/axios-request';

const PHONE_TOKEN = '{phone}';

/**
 * Mirrors the server's `walkInMessage: z.string().max(320)` in the site-config
 * route. It has to be repeated here because the box had no limit of any kind:
 * a longer message was rejected with a 400 that the UI reported as a success,
 * so the shop believed it had saved text that was never stored.
 */
const MAX_LENGTH = 320;

const SAVE_FAILED = 'ذخیرهٔ متن پیامک ناموفق بود.';

/**
 * The text the kiosk sends back when someone leaves their number.
 *
 * This used to be a constant in the source: changing a single word meant a
 * deploy. It is now ordinary editable text, with `{phone}` substituted at send
 * time — the only token, kept deliberately small so counter staff can edit the
 * message without learning a template language.
 */
export default function KioskMessageEditor() {
  const [message, setMessage] = useState('');
  const [initial, setInitial] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await requestJson<{ data: { walkInMessage?: string } }>(
        '/api/settings/site-config',
      );
      // A failed load also arrives as data, and silently showing an empty box
      // would look exactly like "the shop has not written a message yet".
      if (response.error) {
        setFeedback({
          tone: 'error',
          text: readableApiError(response.error, SAVE_FAILED) ?? SAVE_FAILED,
        });
        return;
      }
      const current = response.data?.walkInMessage ?? '';
      setMessage(current);
      setInitial(current);
    } catch {
      setFeedback({ tone: 'error', text: 'بارگیری متن پیامک ناموفق بود.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      const response = await requestJson<{ data?: { walkInMessage?: string } }>(
        '/api/settings/site-config',
        {
          method: 'PATCH',
          body: JSON.stringify({ walkInMessage: message }),
        },
      );
      // `requestJson` resolves for 4xx/5xx too, so without this the box reported
      // "saved" for a message the server had rejected — and the kiosk kept
      // sending the previous text (or the built-in default) with nobody aware.
      if (response.error) {
        setFeedback({
          tone: 'error',
          text: readableApiError(response.error, SAVE_FAILED) ?? SAVE_FAILED,
        });
        return;
      }
      // Trust what came back rather than what was typed: the server trims, so
      // echoing the stored value keeps "unsaved changes" honest.
      const saved = response.data?.walkInMessage ?? message.trim();
      setMessage(saved);
      setInitial(saved);
      setFeedback({ tone: 'success', text: 'متن پیامک ذخیره شد.' });
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: error instanceof Error ? error.message : 'ذخیرهٔ متن پیامک ناموفق بود.',
      });
    } finally {
      setSaving(false);
    }
  }

  const dirty = message !== initial;
  const hasPhoneToken = message.includes(PHONE_TOKEN);
  const tooLong = message.trim().length > MAX_LENGTH;

  return (
    <Paper elevation={0} sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: 2, boxShadow: 1 }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 2 }}>
        <SmsRoundedIcon color="secondary" />
        <Typography variant="h6" fontWeight={900}>
          متن پیامک خوش‌آمد کیوسک
        </Typography>
      </Stack>

      {loading ? (
        <CircularProgress size={20} />
      ) : (
        <Stack gap={1.5}>
          <TextField
            label="متن پیامک"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            multiline
            minRows={3}
            fullWidth
            placeholder="اگر خالی بماند، متن پیش‌فرض سیستم ارسال می‌شود."
            error={tooLong}
            helperText={
              tooLong
                ? `متن ${message.trim().length} نویسه است و بیش از ${MAX_LENGTH} نویسه ذخیره نمی‌شود.`
                : hasPhoneToken
                  ? `${PHONE_TOKEN} با شمارهٔ واردشده جایگزین می‌شود. (${message.trim().length}/${MAX_LENGTH})`
                  : `می‌توانید ${PHONE_TOKEN} بنویسید تا شمارهٔ مشتری در متن قرار بگیرد. (${message.trim().length}/${MAX_LENGTH})`
            }
          />

          {feedback && <Alert severity={feedback.tone}>{feedback.text}</Alert>}

          <Stack direction="row" gap={1}>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSave}
              disabled={!dirty || saving || tooLong}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
              sx={{ alignSelf: 'flex-start' }}
            >
              {saving ? 'در حال ذخیره…' : 'ذخیرهٔ متن'}
            </Button>
            {dirty && (
              <Button color="inherit" onClick={() => setMessage(initial)} disabled={saving}>
                انصراف
              </Button>
            )}
          </Stack>
        </Stack>
      )}
    </Paper>
  );
}
