'use client';

import {
  Check,
  ImagePlus,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { useAiImageDialogController } from './index.ai-image-dialog-controller';

type Model = ReturnType<typeof useAiImageDialogController>;

export function renderAiImageDialog(model: Model) {
  const {
    open,
    sampleMediaIds,
    fileInputRef,
    baseImage,
    setBaseImage,
    busyGenerate,
    busySave,
    viewer,
    setViewer,
    prompts,
    selectedPromptIds,
    systemPrompt,
    setSystemPrompt,
    loadingPrompts,
    savingPrompt,
    deletingPromptId,
    newPromptName,
    setNewPromptName,
    newPromptText,
    setNewPromptText,
    handleClose,
    handleFileChange,
    handleSampleSelect,
    getRootProps,
    getInputProps,
    isDragActive,
    toggleCheck,
    togglePromptSelection,
    handleDeletePrompt,
    selectedCount,
    selectedPrompts,
    fetchPrompts,
    handleGenerate,
    handleCreatePrompt,
    handleSaveAll,
    items,
  } = model;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleClose();
      }}
    >
      <DialogOverlay className="z-40 bg-black/50 backdrop-blur-sm" />
      <DialogContent
        aria-labelledby="ai-image-dialog-title"
        className="inset-0 top-0 z-50 flex h-dvh max-h-none w-screen max-w-none translate-y-0 flex-col overflow-hidden rounded-none border-0 bg-background p-0 shadow-none"
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b bg-background px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle id="ai-image-dialog-title" className="text-base sm:text-lg">
                ویرایش تصویر با هوش مصنوعی
              </DialogTitle>
              <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">
                تصویر نمونه و پرامپت را انتخاب کنید، سپس خروجی‌ها را ذخیره کنید.
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" aria-label="بستن" onClick={handleClose}>
            <X aria-hidden="true" />
          </Button>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
            <div
              {...getRootProps({
                className: cn(
                  'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-5 py-8 text-center transition-colors sm:py-10',
                  isDragActive
                    ? 'border-primary bg-primary/5'
                    : 'border-border bg-muted/20 hover:border-primary/60 hover:bg-muted/40',
                ),
              })}
            >
              <input {...getInputProps()} />
              <span className="flex size-12 items-center justify-center rounded-full bg-background text-primary shadow-sm">
                <Upload aria-hidden="true" className="size-5" />
              </span>
              <p className="font-medium">
                {isDragActive
                  ? 'تصویر را اینجا رها کنید'
                  : 'تصویر پایه را اینجا رها کنید یا از دکمه انتخاب تصویر استفاده کنید'}
              </p>
              <p className="text-sm text-muted-foreground">
                این تصویر برای تمام پرامپت‌های انتخابی استفاده می‌شود.
              </p>
              {busyGenerate || busySave ? (
                <span className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  {busyGenerate ? 'در حال تولید تصاویر…' : 'در حال ذخیره…'}
                </span>
              ) : null}
            </div>

            {baseImage ? (
              <section className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center sm:p-4">
                <img
                  src={baseImage.url}
                  alt="تصویر ورودی"
                  className="size-24 shrink-0 rounded-lg border object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="break-all font-medium">{baseImage.file.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    اندازه: {Math.round(baseImage.file.size / 1024)} کیلوبایت
                  </p>
                </div>
                <Button variant="outline" onClick={() => setBaseImage(null)}>
                  <Trash2 aria-hidden="true" />
                  حذف تصویر
                </Button>
              </section>
            ) : (
              <p className="rounded-lg border border-dashed py-5 text-center text-sm text-muted-foreground">
                هنوز تصویری انتخاب نشده است.
              </p>
            )}

            {sampleMediaIds.length > 0 ? (
              <section className="space-y-3">
                <div>
                  <h3 className="font-semibold">تصاویر فعلی واریانت برای نمونه</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    روی تصویر بزنید تا به‌عنوان تصویر پایه استفاده شود.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  {sampleMediaIds.map((mediaId, index) => (
                    <button
                      key={`${mediaId}-${index}`}
                      type="button"
                      onClick={() => void handleSampleSelect(mediaId)}
                      aria-label={`انتخاب تصویر نمونه ${index + 1}`}
                      className="size-24 overflow-hidden rounded-lg border bg-card p-1 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <img
                        src={`/api/media/${mediaId}`}
                        alt={`تصویر نمونه ${index + 1}`}
                        className="size-full rounded-md object-cover"
                      />
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            <Accordion type="multiple" className="rounded-xl border bg-card px-4">
              <AccordionItem value="system-prompt">
                <AccordionTrigger>پرامپت سیستم</AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2">
                    <Label htmlFor="ai-image-system-prompt">پرامپت سیستمی (قابل ویرایش)</Label>
                    <Textarea
                      id="ai-image-system-prompt"
                      dir="ltr"
                      className="min-h-32 text-left"
                      value={systemPrompt}
                      onChange={(event) => setSystemPrompt(event.target.value)}
                      placeholder="پرامپت پایه برای همه پردازش‌ها"
                    />
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="saved-prompts">
                <AccordionTrigger>پرامپت‌های شما</AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-5">
                    <section className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold">پرامپت‌های ذخیره‌شده</h3>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void fetchPrompts()}
                          disabled={loadingPrompts}
                        >
                          {loadingPrompts ? (
                            <LoaderCircle aria-hidden="true" className="animate-spin" />
                          ) : (
                            <RefreshCw aria-hidden="true" />
                          )}
                          به‌روزرسانی
                        </Button>
                      </div>

                      {loadingPrompts ? (
                        <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
                          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                          در حال بارگذاری پرامپت‌ها…
                        </div>
                      ) : prompts.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          هنوز پرامپتی ذخیره نشده است. از فرم زیر یک پرامپت جدید بسازید.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {prompts.map((prompt) => {
                            const selected = selectedPromptIds.includes(prompt.id);
                            const deleting = deletingPromptId === prompt.id;

                            return (
                              <div
                                key={prompt.id}
                                className={cn(
                                  'flex items-start gap-3 rounded-lg border p-3 transition-colors',
                                  selected
                                    ? 'border-primary bg-primary/5'
                                    : 'border-border bg-background',
                                )}
                              >
                                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                                  <Checkbox
                                    checked={selected}
                                    onChange={() => togglePromptSelection(prompt.id)}
                                    aria-label={`انتخاب ${prompt.name}`}
                                    className="mt-1 shrink-0"
                                  />
                                  <span className="min-w-0 space-y-1">
                                    <span className="block font-semibold">{prompt.name}</span>
                                    <span className="block whitespace-pre-wrap break-words text-sm text-muted-foreground">
                                      {prompt.prompt}
                                    </span>
                                  </span>
                                </label>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  aria-label={`حذف ${prompt.name}`}
                                  disabled={deleting}
                                  onClick={() => void handleDeletePrompt(prompt.id)}
                                  className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                                >
                                  {deleting ? (
                                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                                  ) : (
                                    <Trash2 aria-hidden="true" />
                                  )}
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    <section className="space-y-3 border-t pt-4">
                      <div>
                        <h3 className="font-semibold">ایجاد پرامپت جدید</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          پرامپت پس از ذخیره به‌طور خودکار انتخاب می‌شود.
                        </p>
                      </div>
                      <div className="grid gap-3">
                        <div className="space-y-2">
                          <Label htmlFor="ai-image-new-prompt-name">نام پرامپت</Label>
                          <Input
                            id="ai-image-new-prompt-name"
                            value={newPromptName}
                            onChange={(event) => setNewPromptName(event.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="ai-image-new-prompt-text">متن پرامپت</Label>
                          <Textarea
                            id="ai-image-new-prompt-text"
                            className="min-h-24"
                            value={newPromptText}
                            onChange={(event) => setNewPromptText(event.target.value)}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button onClick={handleCreatePrompt} disabled={savingPrompt}>
                          {savingPrompt ? (
                            <LoaderCircle aria-hidden="true" className="animate-spin" />
                          ) : (
                            <Check aria-hidden="true" />
                          )}
                          {savingPrompt ? 'در حال ذخیره…' : 'ذخیره پرامپت'}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setNewPromptName('');
                            setNewPromptText('');
                          }}
                        >
                          پاک‌سازی فرم
                        </Button>
                      </div>
                    </section>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            {prompts.length > 0 ? (
              <section className="flex flex-wrap gap-x-5 gap-y-3" aria-label="انتخاب پرامپت‌ها">
                {prompts.map((prompt) => (
                  <label key={prompt.id} className="inline-flex cursor-pointer items-center gap-2">
                    <Checkbox
                      checked={selectedPromptIds.includes(prompt.id)}
                      onChange={() => togglePromptSelection(prompt.id)}
                    />
                    <span className="text-sm">{prompt.name}</span>
                  </label>
                ))}
              </section>
            ) : null}

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold">تصاویر تولیدشده</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    تصویرها را انتخاب کنید تا در فرم محصول ذخیره شوند.
                  </p>
                </div>
                {items.length > 0 ? (
                  <Badge variant="secondary">
                    {selectedCount} از {items.length} انتخاب‌شده
                  </Badge>
                ) : null}
              </div>

              {items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-12 text-center text-muted-foreground">
                  <ImagePlus aria-hidden="true" className="size-8 opacity-60" />
                  <p className="text-sm">هنوز تصویری اضافه نشده است.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {items.map((item) => (
                    <article key={item.id} className="overflow-hidden rounded-xl border bg-card">
                      <button
                        type="button"
                        onClick={() => setViewer({ open: true, src: item.url })}
                        aria-label={`بزرگ‌نمایی ${item.promptName}`}
                        className="group relative block aspect-square w-full overflow-hidden bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <img
                          src={item.url}
                          alt={`تصویر تولیدشده با پرامپت ${item.promptName}`}
                          loading="lazy"
                          className="size-full object-cover transition-transform group-hover:scale-[1.03]"
                        />
                        <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/75 to-transparent p-3 pt-8 text-start text-sm text-white">
                          <span className="line-clamp-2">{item.promptName}</span>
                          <ZoomIn aria-hidden="true" className="size-4 shrink-0" />
                        </span>
                      </button>
                      <label className="flex cursor-pointer items-center gap-2 p-3">
                        <Checkbox
                          checked={item.checked}
                          onChange={() => toggleCheck(item.id)}
                          aria-label={`انتخاب تصویر ${item.promptName}`}
                        />
                        <span className="text-sm text-muted-foreground">
                          {item.checked ? 'انتخاب‌شده' : 'انتخاب برای ذخیره'}
                        </span>
                      </label>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleFileChange}
            />
          </div>
        </main>

        <footer className="flex shrink-0 flex-col-reverse gap-3 border-t bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Button variant="ghost" onClick={handleClose}>
            بستن
          </Button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={busyGenerate || busySave}
            >
              <ImagePlus aria-hidden="true" />
              انتخاب تصویر
            </Button>
            <Button
              variant="secondary"
              onClick={handleGenerate}
              disabled={busyGenerate || busySave || !baseImage || selectedPrompts.length === 0}
            >
              {busyGenerate ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              {busyGenerate ? 'در حال تولید…' : `تولید (${selectedPrompts.length})`}
            </Button>
            <Button onClick={handleSaveAll} disabled={busySave || selectedCount === 0}>
              {busySave ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <Check aria-hidden="true" />
              )}
              {busySave ? 'در حال ذخیره…' : `ذخیره (${selectedCount})`}
            </Button>
          </div>
        </footer>
      </DialogContent>

      <Dialog
        open={viewer.open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setViewer({ open: false });
        }}
      >
        <DialogOverlay className="z-[60] bg-black/75" />
        <DialogContent
          aria-labelledby="ai-image-viewer-title"
          className="z-[70] max-h-[90vh] max-w-6xl overflow-y-auto p-4 sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <DialogTitle id="ai-image-viewer-title">نمایش تصویر</DialogTitle>
            <Button
              variant="ghost"
              size="icon"
              aria-label="بستن نمایش تصویر"
              onClick={() => setViewer({ open: false })}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
          {viewer.src ? (
            <img
              src={viewer.src}
              alt="نمایش بزرگ تصویر تولیدشده"
              className="mx-auto max-h-[75vh] max-w-full object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
