import { Alert } from '@/components/ui/alert';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Send, X } from 'lucide-react';
import { ShinyText } from '@/components/react-bits/shiny';
import { MessageBubble } from '../../products/components/llm-text';
import { FuzzyText } from '@/components/react-bits';

import type { useAIProductTypeChatDialogController } from './llm-text.aiproduct-type-chat-dialog-controller';

type Model = ReturnType<typeof useAIProductTypeChatDialogController>;

export function renderAIProductTypeChatDialog(model: Model) {
  const {
    open,
    title,
    messages,
    loading,
    axiosErrors,
    easyLLMErrors,
    toolErrors,
    input,
    setInput,
    viewportRef,
    handleClose,
    handleSend,
  } = model;
  const errorCount = easyLLMErrors.length + axiosErrors.length + toolErrors.length;

  return (
    <Dialog
      open={!!open}
      onOpenChange={(next) => {
        if (!next) handleClose();
      }}
    >
      <DialogOverlay />
      <DialogContent className="max-w-3xl overflow-hidden p-0">
        <header className="flex items-center gap-3 border-b px-5 py-4">
          <DialogTitle className="flex-1">{title}</DialogTitle>
          <Button variant="ghost" size="icon" onClick={handleClose} aria-label="بستن">
            <X />
          </Button>
        </header>

        <div ref={viewportRef} className="max-h-[480px] overflow-auto px-4 py-4">
          <div className="space-y-3">
            {messages
              .filter((message) => message.role !== 'system')
              .map((message, index) => (
                <MessageBubble
                  key={index}
                  role={message.role}
                  text={message.content || ''}
                  tools={message.tool_calls as any}
                />
              ))}
            {loading ? (
              <div className="px-2 text-start">
                <ShinyText text="در حال پردازش..." speed={1} />
              </div>
            ) : null}

            {errorCount > 0 ? (
              <Accordion type="single" collapsible className="rounded-lg border px-3">
                <AccordionItem value="errors" className="border-0">
                  <AccordionTrigger>
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-medium">خطاهای سیستم</span>
                      <Badge variant="destructive">{errorCount}</Badge>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    <Alert className="space-y-1 border-destructive/30 bg-destructive/5 text-destructive">
                      {[...easyLLMErrors, ...toolErrors, ...axiosErrors].map((error) => (
                        <p key={error.timestamp}>{error.message}</p>
                      ))}
                    </Alert>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            ) : null}
          </div>

          {messages.length === 1 ? (
            <div className="flex min-h-56 w-full flex-col items-center justify-center gap-2">
              <FuzzyText>Deepseek Assistant</FuzzyText>
              <ShinyText text="Waiting for orders master" speed={1} />
            </div>
          ) : null}
        </div>

        <Separator />

        <div className="flex items-end gap-2 p-4">
          <Textarea
            className="min-h-24 max-h-40 resize-y"
            placeholder="اینجا بنویسید یا جای‌گذاری کنید…"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void handleSend();
              }
            }}
          />
          <Button
            type="button"
            size="icon"
            onClick={() => handleSend()}
            disabled={loading || !input.trim()}
            aria-label="ارسال"
          >
            {loading ? <Loader2 className="animate-spin" /> : <Send className="rotate-180" />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
