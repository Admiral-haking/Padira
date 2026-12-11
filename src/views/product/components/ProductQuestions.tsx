'use client';

import { MessageCircle, MessageSquareReply } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { PublicQuestion } from '@/services/reviews/questionService';
import { formatReviewDate } from './view-client-helpers';

type ProductQuestionsProps = {
  productId: string;
  productSlug: string;
  productTitle: string;
  questions?: PublicQuestion[];
};

export default function ProductQuestions({
  productId,
  productSlug,
  productTitle,
  questions,
}: ProductQuestionsProps) {
  const [question, setQuestion] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const items = questions ?? [];

  const submit = async () => {
    const trimmed = question.trim();
    if (trimmed.length < 5 || status === 'sending') return;
    setStatus('sending');
    try {
      await axios.post('/api/product-questions', {
        productId,
        productSlug,
        productTitle,
        question: trimmed,
        askerName: name.trim() || undefined,
      });
      setStatus('sent');
      setQuestion('');
      setName('');
    } catch {
      setStatus('error');
    }
  };

  return (
    <Accordion
      type="single"
      collapsible
      id="product-questions"
      className="mt-3 rounded-xl border border-border bg-card md:mt-4"
    >
      <AccordionItem value="questions" className="border-0">
        <AccordionTrigger className="min-h-12 px-3 py-3 text-start hover:no-underline md:px-4">
          <span className="flex items-center gap-2">
            <MessageCircle aria-hidden="true" className="size-5 text-primary" />
            <span className="text-base font-bold">پرسش و پاسخ</span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-3 pb-3 md:px-4">
          {items.length > 0 ? (
            <div className="mb-3 flex flex-col gap-2">
              {items.map((item) => (
                <article key={item.id} className="rounded-lg border border-border bg-card p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-bold text-foreground">
                      {item.askerName ? item.askerName + ': ' : 'پرسش: '}
                      {item.question}
                    </p>
                    {item.answeredAt ? (
                      <time className="shrink-0 text-xs text-muted-foreground">
                        {formatReviewDate(item.answeredAt)}
                      </time>
                    ) : null}
                  </div>
                  <div className="mt-2 flex items-start gap-2">
                    <MessageSquareReply
                      aria-hidden="true"
                      className="mt-1 size-4 shrink-0 text-success"
                    />
                    <p className="text-sm leading-[1.9] text-muted-foreground">{item.answer}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="mb-3 text-sm text-muted-foreground">
              هنوز پرسشی برای این کالا ثبت نشده است. اولین پرسش را شما بپرسید.
            </p>
          )}

          {status === 'sent' ? (
            <div
              role="status"
              className="rounded-lg border border-success/20 bg-success/10 p-4 text-sm text-success"
            >
              پرسش شما ثبت شد و پس از بررسی و پاسخ کارشناسان نمایش داده می‌شود.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-bold">پرسش خود را بپرسید</h3>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="نام (اختیاری)"
                aria-label="نام (اختیاری)"
              />
              <Textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="سوال خود درباره این کالا را بنویسید..."
                aria-label="سوال خود درباره این کالا را بنویسید"
                aria-invalid={status === 'error'}
                className="min-h-24"
              />
              {status === 'error' ? (
                <p role="alert" className="text-sm text-destructive">
                  ثبت پرسش با خطا مواجه شد. دوباره تلاش کنید.
                </p>
              ) : null}
              <Button
                type="button"
                onClick={submit}
                disabled={question.trim().length < 5 || status === 'sending'}
                className="min-h-11 self-start px-5 font-bold"
              >
                {status === 'sending' ? 'در حال ارسال...' : 'ثبت پرسش'}
              </Button>
            </div>
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
