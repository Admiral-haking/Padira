'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { AutoAwesomeRounded, DeleteSweepRounded, SendRounded } from '@mui/icons-material';

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

// Keep the request payload bounded so a long session can't grow the prompt (and
// latency/cost) without limit. We always keep the welcome message visible.
const MAX_HISTORY = 24;

const WELCOME: ChatMessage = {
  role: 'assistant',
  content:
    'سلام. من دستیار انبارداری هستم. می‌توانم عملیات بسازم، موجودی مکانی ثبت کنم، واریانت‌ها را جستجو کنم و وضعیت عملیات‌ها را تغییر بدهم.',
};

const actionLabels: Record<string, string> = {
  create_workflow: 'ساخت عملیات',
  update_workflow_status: 'تغییر وضعیت عملیات',
  delete_workflow: 'حذف عملیات',
  upsert_balance: 'ثبت/ویرایش موجودی مکانی',
  delete_balance: 'حذف موجودی مکانی',
  search_variants: 'جستجوی واریانت',
  list_workflows: 'لیست عملیات‌ها',
  list_balances: 'لیست موجودی مکانی',
  generate_locations: 'ساخت راهرو و قفسه',
  upsert_location: 'ثبت/ویرایش مکان',
  update_location: 'ویرایش مکان',
  delete_location: 'حذف مکان',
  list_locations: 'لیست مکان‌ها',
  get_dashboard: 'داشبورد انبار',
  answer_only: 'پاسخ راهنما',
};

const promptSamples = [
  'برای راهرو B چهار قفسه، دو ستون و سه طبقه بساز',
  'مکان‌های راهرو A را لیست کن',
  'واریانت‌های کم‌موجودی با عکس ناقص را پیدا کن',
  'یک عملیات کنترل کیفیت برای کالای آسیب‌دیده بساز',
];

export default function WmsAiAssistant() {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Keep the conversation pinned to the newest message as it streams in.
  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, loading]);

  function clearChat() {
    setMessages([WELCOME]);
    setError(null);
  }

  async function send(customMessage?: string) {
    const message = (customMessage ?? input).trim();
    if (!message || loading) return;
    setInput('');
    setError(null);
    setLoading(true);
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: message }];
    setMessages(nextMessages);
    try {
      const response = await axiosRequest('/api/admin/wms/assistant', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        // Only send the recent tail of the conversation to the model.
        body: JSON.stringify({ message, history: messages.slice(-MAX_HISTORY) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'دستیار نتوانست درخواست را اجرا کند.');
      if (
        ['generate_locations', 'upsert_location', 'update_location', 'delete_location'].includes(
          payload.action,
        )
      ) {
        window.dispatchEvent(new Event('wms-map-refresh'));
        window.dispatchEvent(new Event('wms-locations-refresh'));
      }
      if (['upsert_balance', 'delete_balance'].includes(payload.action)) {
        window.dispatchEvent(new Event('wms-map-refresh'));
        window.dispatchEvent(new Event('wms-balances-refresh'));
      }
      const reply: ChatMessage = {
        role: 'assistant',
        content: `${payload.reply}\n\nاقدام انجام‌شده: ${actionLabels[payload.action] ?? payload.action}`,
      };
      setMessages([...nextMessages, reply].slice(-MAX_HISTORY));
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'خطا در ارتباط با دستیار');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Paper sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <AutoAwesomeRounded color="primary" />
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" fontWeight={900}>
              دستیار هوش مصنوعی انبارداری
            </Typography>
            <Typography color="text.secondary" variant="body2">
              با زبان فارسی دستور بدهید؛ دستیار با DeepSeek تحلیل می‌کند و عملیات مجاز WMS را اجرا
              می‌کند.
            </Typography>
          </Box>
          <Tooltip title="پاک‌کردن گفتگو">
            <span>
              <IconButton
                onClick={clearChat}
                disabled={loading || messages.length <= 1}
                aria-label="پاک‌کردن گفتگو"
              >
                <DeleteSweepRounded />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
        {error && <Alert severity="error">{error}</Alert>}
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {promptSamples.map((sample) => (
            <Chip
              key={sample}
              label={sample}
              onClick={() => void send(sample)}
              clickable
              disabled={loading}
            />
          ))}
        </Stack>
        <Stack ref={scrollRef} spacing={1.25} sx={{ maxHeight: 320, overflowY: 'auto' }}>
          {messages.map((message, index) => (
            <Paper
              key={`${message.role}-${index}`}
              variant="outlined"
              sx={{
                p: 1.25,
                bgcolor: message.role === 'assistant' ? 'action.hover' : 'background.paper',
                alignSelf: message.role === 'assistant' ? 'flex-start' : 'flex-end',
                maxWidth: '92%',
                whiteSpace: 'pre-line',
              }}
            >
              <Typography variant="body2">{message.content}</Typography>
            </Paper>
          ))}
        </Stack>
        {loading && <LinearProgress />}
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
          <TextField
            label="دستور انبارداری"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            multiline
            minRows={2}
            fullWidth
            placeholder="مثلاً: برای راهرو B چهار قفسه، دو ستون و سه طبقه بساز"
          />
          <Button
            variant="contained"
            endIcon={<SendRounded />}
            onClick={() => void send()}
            disabled={loading}
            sx={{ minWidth: 140 }}
          >
            اجرا
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
