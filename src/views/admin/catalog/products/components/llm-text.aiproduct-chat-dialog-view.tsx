import { LoaderCircle, Send, X } from 'lucide-react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FuzzyText } from '@/components/react-bits';
import { ShinyText } from '@/components/react-bits/shiny';
import ProductLLMRender from './llm-product-render';
import { MessageBubble } from './message-bubble';
import type { useAIProductChatDialogController } from './llm-text.aiproduct-chat-dialog-controller';

type Model = ReturnType<typeof useAIProductChatDialogController>;

export function renderAIProductChatDialog(model: Model) {
  const {
    categories,
    productTypes,
    open,
    title,
    includeVariantImagesForAi,
    setIncludeVariantImagesForAi,
    variantImageAsPrimary,
    setVariantImageAsPrimary,
    messages,
    loading,
    send,
    axiosErrors,
    easyLLMErrors,
    toolErrors,
    input,
    setInput,
    viewportRef,
    handleClose,
    handleSend,
    onKeyDown,
  } = model;
  const errorCount = easyLLMErrors.length + axiosErrors.length + toolErrors.length;

  return (
    <Dialog open={Boolean(open)} onOpenChange={(nextOpen) => !nextOpen && handleClose()}>
      <DialogOverlay className="bg-background/70 backdrop-blur-sm" />
      <DialogContent
        aria-labelledby="product-ai-dialog-title"
        className="fixed inset-0 z-50 h-dvh max-h-dvh w-screen max-w-none translate-y-0 overflow-hidden rounded-none border-0 bg-background p-0 text-foreground shadow-none"
      >
        <div className="flex h-full min-h-0 flex-col">
          <header className="z-10 flex shrink-0 items-center gap-3 border-b bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
            <DialogTitle id="product-ai-dialog-title" className="min-w-0 flex-1 truncate text-base">
              {title}
            </DialogTitle>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleClose}
              aria-label="بستن"
              title="بستن"
            >
              <X aria-hidden="true" />
            </Button>
          </header>

          <div className="flex min-h-0 flex-1 gap-4 overflow-hidden p-3 pb-4 sm:p-5">
            <section
              ref={viewportRef}
              aria-label="گفت‌وگو با دستیار محصول"
              className="min-h-0 min-w-0 flex-1 overflow-y-auto"
            >
              <div className="grid gap-3 border-b px-1 pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">انواع محصول: {productTypes?.length ?? 0}</Badge>
                  <Badge>نوع محصول ارائه‌شده</Badge>
                  <Badge variant="outline">دسته‌ها: {categories?.length ?? 0}</Badge>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-6">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="product-ai-include-images"
                      checked={includeVariantImagesForAi}
                      onChange={(event) => setIncludeVariantImagesForAi(event.target.checked)}
                    />
                    <Label htmlFor="product-ai-include-images" className="text-xs">
                      استفاده از تصاویر فعلی واریانت‌ها
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="product-ai-primary-image"
                      checked={variantImageAsPrimary}
                      onChange={(event) => setVariantImageAsPrimary(event.target.checked)}
                    />
                    <Label htmlFor="product-ai-primary-image" className="text-xs">
                      اولین تصویر، تصویر اصلی واریانت باشد
                    </Label>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 py-4">
                {messages
                  .filter((message) => message.role !== 'system')
                  .map((message, index) => (
                    <MessageBubble
                      key={index}
                      role={message.role}
                      text={message.content || ''}
                      tools={message.tool_calls as any}
                      send={send}
                    />
                  ))}

                {loading ? (
                  <div className="px-2">
                    <ShinyText text="در حال پردازش..." speed={1} />
                  </div>
                ) : null}

                {errorCount > 0 ? (
                  <Accordion type="single" collapsible className="rounded-lg border px-4">
                    <AccordionItem value="system-errors" className="border-0">
                      <AccordionTrigger className="py-3 hover:no-underline">
                        <span className="flex items-center gap-2 text-xs">
                          خطاهای سیستم
                          <Badge variant="destructive">{errorCount}</Badge>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="grid gap-2 text-sm text-muted-foreground">
                        {easyLLMErrors.map((error) => (
                          <p key={error.timestamp}>{error.message}</p>
                        ))}
                        {toolErrors.map((error) => (
                          <p key={error.timestamp}>{error.message}</p>
                        ))}
                        {axiosErrors.map((error) => (
                          <p key={error.timestamp}>{error.message}</p>
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                ) : null}
              </div>

              {messages.length === 1 ? (
                <div className="flex min-h-[35vh] flex-col items-center justify-center gap-3 text-center">
                  <FuzzyText children="Deepseek Assistant" fontSize={32} />
                  <ShinyText text="برای شروع، توضیحات محصول را بنویسید" speed={1} />
                </div>
              ) : null}
            </section>

            <aside className="hidden max-h-full w-[400px] shrink-0 overflow-y-auto rounded-xl border bg-card p-4 md:block">
              <h2 className="mb-4 text-sm font-semibold">اطلاعات محصول</h2>
              <ProductLLMRender categories={categories} productTypes={productTypes} />
            </aside>
          </div>

          <footer className="z-10 shrink-0 border-t bg-background/95 p-3 backdrop-blur sm:px-5">
            <div className="mx-auto flex max-w-5xl items-end gap-2">
              <Textarea
                rows={2}
                className="max-h-36 min-h-16 flex-1 resize-y"
                placeholder="اینجا بنویسید یا جای‌گذاری کنید…"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onKeyDown}
              />
              <Button
                type="button"
                size="icon"
                title="ارسال"
                aria-label="ارسال"
                onClick={() => handleSend()}
                disabled={loading || !input.trim()}
              >
                {loading ? (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <Send aria-hidden="true" className="size-4 rotate-180" />
                )}
              </Button>
            </div>
            <div className="mx-auto mt-2 flex max-w-5xl flex-wrap gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setInput((value) => (value ? value + '\n' : '') + 'عنوان: ')}
              >
                عنوان
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  setInput((value) => (value ? value + '\n' : '') + 'قیمت پایه (تومان): ')
                }
              >
                قیمت
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setInput((value) => (value ? value + '\n' : '') + 'واریانت‌ها: ')}
              >
                واریانت‌ها
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  setInput((value) => (value ? value + '\n' : '') + 'تخفیف: ٪ و تاریخ‌ها: ')
                }
              >
                تخفیف
              </Button>
            </div>
          </footer>
        </div>
      </DialogContent>
    </Dialog>
  );
}
