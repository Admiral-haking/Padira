'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { useCallback, useState } from 'react';
import { LoaderCircle, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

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
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="space-y-3 p-4">
        <div>
          <h2 className="font-extrabold">گفتگو با موتور سئو</h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            سؤال بپرس یا دستور بده؛ دستیار وضعیت را گزارش می‌دهد و عملیات را اجرا می‌کند.
          </p>
        </div>
        {messages.length > 0 ? (
          <div
            role="log"
            aria-label="گفت‌وگو با موتور سئو"
            aria-live="polite"
            className="flex max-h-80 flex-col gap-2 overflow-auto rounded-lg bg-muted/50 p-3"
          >
            {messages.map((message, index) => (
              <div
                key={index}
                className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm leading-6 ${
                  message.role === 'user'
                    ? 'self-start bg-primary text-primary-foreground'
                    : 'self-end border bg-background text-foreground'
                }`}
              >
                {message.content}
              </div>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <Button
              key={suggestion}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void send(suggestion)}
              disabled={sending}
              className="h-auto min-h-8 whitespace-normal text-right leading-5"
            >
              {suggestion}
            </Button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <Textarea
            rows={2}
            className="max-h-32 min-h-11 resize-y"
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
            type="button"
            aria-label="ارسال پیام"
            onClick={() => void send(input)}
            disabled={sending || !input.trim()}
            className="size-11 shrink-0 p-0"
          >
            {sending ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Send aria-hidden="true" className="size-4" />
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
