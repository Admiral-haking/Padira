'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Send, Sparkles, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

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
    <Card dir="rtl">
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          <Sparkles aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-black">دستیار هوش مصنوعی انبارداری</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              با زبان فارسی دستور بدهید؛ دستیار با DeepSeek تحلیل می‌کند و عملیات مجاز WMS را اجرا
              می‌کند.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={clearChat}
            disabled={loading || messages.length <= 1}
            aria-label="پاک‌کردن گفتگو"
            title="پاک‌کردن گفتگو"
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
            {error}
          </Alert>
        )}
        <div className="flex flex-wrap gap-2">
          {promptSamples.map((sample) => (
            <Button
              key={sample}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void send(sample)}
              disabled={loading}
              className="h-auto whitespace-normal py-2 text-start"
            >
              {sample}
            </Button>
          ))}
        </div>
        <div
          ref={scrollRef}
          aria-live="polite"
          className="max-h-80 space-y-3 overflow-y-auto rounded-lg border bg-muted/20 p-3"
        >
          {messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={`max-w-[92%] whitespace-pre-line rounded-xl border p-3 text-sm leading-6 ${message.role === 'assistant' ? 'me-auto bg-background' : 'ms-auto border-primary/20 bg-primary/5'}`}
            >
              {message.content}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              در حال اجرای درخواست…
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Textarea
            aria-label="دستور انبارداری"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            placeholder="مثلاً: برای راهرو B چهار قفسه، دو ستون و سه طبقه بساز"
            className="min-h-24 flex-1"
          />
          <Button type="button" onClick={() => void send()} disabled={loading} className="sm:min-w-36">
            {loading ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Send aria-hidden="true" />}
            اجرا
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
