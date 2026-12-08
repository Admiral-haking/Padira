'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { useCallback, useState } from 'react';
import { SendRounded } from '@mui/icons-material';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

const suggestions = [
  'وضعیت سئو و گوگل را خلاصه کن',
  'پرتقاضاترین کوئری‌های گوگل کدام‌اند؟',
  'یک دور بهینه‌سازی متادیتا اجرا کن',
  'صفحات فرود جدید بساز و برای تأیید آماده کن',
  'در اینترنت بگرد: فروشگاه‌های لوازم قنادی مشهد چه محتوایی منتشر می‌کنند؟',
];

export function SeoAssistantPanel({ onAfterAction }: { onAfterAction: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || sending) return;
      setSending(true);
      setInput('');
      const history = messages.slice(-8);
      setMessages((prev) => [...prev, { role: 'user', content: message }]);
      try {
        const res = await axiosRequest('/api/admin/seo/assistant', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, history }),
        });
        const payload = await safeJson(res);
        if (!res.ok || payload.error) throw new Error(payload.error || 'پاسخ دستیار ناموفق بود');
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: String(payload.reply || 'انجام شد.') },
        ]);
        if (
          ['sync_google', 'refresh_trends', 'optimize_batch', 'generate_landings'].includes(
            String(payload.action),
          )
        ) {
          onAfterAction();
        }
      } catch (error) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: error instanceof Error ? error.message : 'خطا در دستیار سئو',
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [messages, sending, onAfterAction],
  );

  return (
    <Paper sx={{ p: 2 }}>
      <Typography fontWeight={900} mb={0.5}>
        گفتگو با موتور سئو
      </Typography>
      <Typography variant="caption" color="text.secondary">
        سؤال بپرس یا دستور بده؛ دستیار وضعیت را گزارش می‌دهد و عملیات را اجرا می‌کند.
      </Typography>
      {messages.length > 0 && (
        <Stack
          spacing={1}
          sx={{
            mt: 1.5,
            maxHeight: 320,
            overflow: 'auto',
            p: 1,
            bgcolor: 'action.hover',
            borderRadius: 1,
          }}
        >
          {messages.map((message, index) => (
            <Box
              key={index}
              sx={{
                alignSelf: message.role === 'user' ? 'flex-start' : 'flex-end',
                maxWidth: '85%',
                px: 1.5,
                py: 1,
                borderRadius: 2,
                bgcolor: message.role === 'user' ? 'primary.main' : 'background.paper',
                color: message.role === 'user' ? 'primary.contrastText' : 'text.primary',
                border: message.role === 'assistant' ? '1px solid' : 'none',
                borderColor: 'divider',
              }}
            >
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                {message.content}
              </Typography>
            </Box>
          ))}
        </Stack>
      )}
      <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1.5 }}>
        {suggestions.map((suggestion) => (
          <Chip
            key={suggestion}
            size="small"
            label={suggestion}
            onClick={() => void send(suggestion)}
            disabled={sending}
            variant="outlined"
          />
        ))}
      </Stack>
      <Stack direction="row" gap={1} sx={{ mt: 1.5 }} alignItems="flex-end">
        <TextField
          fullWidth
          size="small"
          multiline
          maxRows={4}
          placeholder="پیام خود را بنویسید…"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void send(input);
            }
          }}
          disabled={sending}
        />
        <Button
          variant="contained"
          onClick={() => void send(input)}
          disabled={sending || !input.trim()}
          sx={{ minWidth: 0, px: 2 }}
        >
          {sending ? (
            <CircularProgress size={18} color="inherit" />
          ) : (
            <SendRounded fontSize="small" />
          )}
        </Button>
      </Stack>
    </Paper>
  );
}
