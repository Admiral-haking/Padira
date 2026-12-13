'use client';

import { Controller } from 'react-hook-form';
import { LoaderCircle, MessageSquareText, RotateCcw, Settings2, Sparkles } from 'lucide-react';
import Link from 'next/link';

import { Alert } from '@/components/ui/alert';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Form } from '@/components/hook-form';
import { AdminFormErrorSummary, AdminSubmitButton } from '@/components/admin/form-system';
import type { useSiteConfigFormController } from './site-config-form.site-config-form-controller';
import SmsTemplatesField from './components/sms-templates-field';
import SmartPopupField from './components/smart-popup-field';
import EnvironmentVariablesCard from './components/environment-card';
import EnvironmentSecretEditor from './components/environment-secret-editor';
import EssentialConfigFieldset from './components/essential-config-fieldset';

type Model = ReturnType<typeof useSiteConfigFormController>;

export function renderSiteConfigForm(model: Model) {
  const {
    envSummary,
    envHealth,
    loading,
    error,
    refresh,
    methods,
    canEdit,
    saving,
    testingBale,
    settingBaleWebhook,
    sendingBaleSummary,
    hasDataLoadedRef,
    llmURL,
    setLlmURL,
    gtpURL,
    setGptURL,
    envLookup,
    handleSubmit,
    handleReset,
    handleApplyRecommendedSchedules,
    handleTestBale,
    handleSendBaleSummary,
    handleSetBaleWebhook,
  } = model;

  if (loading && !hasDataLoadedRef.current) {
    return (
      <Card className="gap-0 rounded-xl border-border p-0 shadow-none">
        <CardContent className="grid min-h-52 place-items-center p-8">
          <LoaderCircle aria-label="در حال بارگذاری تنظیمات" className="size-7 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="gap-0 rounded-xl border-border p-0 shadow-none">
      <CardHeader className="gap-1 border-b px-4 py-4 sm:px-6">
        <CardTitle className="text-lg font-bold">تنظیمات سایت</CardTitle>
        <CardDescription className="text-sm leading-7">
          تنظیمات اصلی را باز کنید؛ بخش‌های پیشرفته به‌صورت جمع‌شده‌اند.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6 p-4 sm:p-6">
        {error ? (
          <Alert
            role="alert"
            className="flex items-center justify-between gap-3 border-destructive/30 bg-destructive/5 text-destructive"
          >
            <span>{error}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => void refresh()}
            >
              تلاش مجدد
            </Button>
          </Alert>
        ) : null}

        {!canEdit ? (
          <Alert className="border-warning/40 bg-warning/5 leading-7 text-warning-foreground">
            شما تنها مجاز به مشاهده تنظیمات هستید. برای ویرایش با مدیر سیستم هماهنگ شوید.
          </Alert>
        ) : null}

        {envSummary.length ? (
          <div className="space-y-4">
            <EnvironmentVariablesCard envSummary={envSummary} envHealth={envHealth} />
            <EnvironmentSecretEditor items={envSummary} canEdit={canEdit} onSaved={refresh} />
          </div>
        ) : null}

        <Form methods={methods as any} onSubmit={handleSubmit}>
          <AdminFormErrorSummary error={error} />
          <div className="space-y-4">
            <Accordion type="multiple" defaultValue={['base']} className="space-y-3">
              <AccordionItem value="base" className="overflow-hidden rounded-xl border px-4">
                <AccordionTrigger className="text-right hover:no-underline">
                  <div className="flex min-w-0 items-center gap-3">
                    <Settings2 aria-hidden="true" className="size-5 shrink-0 text-primary" />
                    <div className="min-w-0 space-y-1">
                      <p className="font-bold">تنظیمات پایه و زمان‌بندی</p>
                      <p className="text-xs font-normal leading-6 text-muted-foreground">
                        راه‌اندازی، سرویس‌های هوش مصنوعی و زمان‌بندی‌ها
                      </p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-4">
                    <Controller
                      control={methods.control}
                      name="isOnboardingComplete"
                      render={({ field }) => (
                        <div className="flex min-h-12 items-center justify-between gap-4 rounded-lg border bg-background px-3 py-2">
                          <Label htmlFor="site-config-onboarding" className="cursor-pointer leading-6">
                            فرآیند راه‌اندازی کامل شده است
                          </Label>
                          <Switch
                            id="site-config-onboarding"
                            name={field.name}
                            checked={Boolean(field.value)}
                            onChange={(event) => field.onChange(event.currentTarget.checked)}
                            onBlur={field.onBlur}
                            ref={field.ref}
                            disabled={saving || !canEdit}
                          />
                        </div>
                      )}
                    />

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="site-config-deepseek-url">نشانی اتصال DeepSeek</Label>
                        <Input
                          id="site-config-deepseek-url"
                          type="url"
                          dir="ltr"
                          value={llmURL ?? ''}
                          onChange={(event) => setLlmURL(event.target.value)}
                          disabled={saving || !canEdit}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="site-config-image-gpt-url">نشانی اتصال GPT تصویر</Label>
                        <Input
                          id="site-config-image-gpt-url"
                          type="url"
                          dir="ltr"
                          value={gtpURL ?? ''}
                          onChange={(event) => setGptURL(event.target.value)}
                          disabled={saving || !canEdit}
                        />
                      </div>
                    </div>

                    <EssentialConfigFieldset disabled={saving || !canEdit} envLookup={envLookup} />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={saving || !canEdit}
                      onClick={handleApplyRecommendedSchedules}
                    >
                      اعمال زمان‌بندی پیشنهادی
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="bale" className="overflow-hidden rounded-xl border px-4">
                <AccordionTrigger className="text-right hover:no-underline">
                  <span className="font-bold">ربات بله و اعلان مدیریتی</span>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving || testingBale || !canEdit}
                      onClick={handleTestBale}
                    >
                      {testingBale ? <LoaderCircle className="animate-spin" /> : null}
                      تست ربات بله
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving || sendingBaleSummary || !canEdit}
                      onClick={handleSendBaleSummary}
                    >
                      {sendingBaleSummary ? <LoaderCircle className="animate-spin" /> : null}
                      ارسال خلاصه فروش امروز
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving || settingBaleWebhook || !canEdit}
                      onClick={handleSetBaleWebhook}
                    >
                      {settingBaleWebhook ? <LoaderCircle className="animate-spin" /> : null}
                      ثبت وبهوک بله
                    </Button>
                    <Button asChild type="button" variant="ghost">
                      <Link href="/admin/bale">پنل کامل ربات بله</Link>
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="sms" className="overflow-hidden rounded-xl border px-4">
                <AccordionTrigger className="text-right hover:no-underline">
                  <div className="flex min-w-0 items-center gap-3">
                    <MessageSquareText aria-hidden="true" className="size-5 shrink-0 text-primary" />
                    <div className="min-w-0 space-y-1">
                      <p className="font-bold">پیامک‌ها و متن‌های قابل ویرایش</p>
                      <p className="text-xs font-normal leading-6 text-muted-foreground">
                        فقط پیامک‌هایی را که استفاده می‌کنید باز و فعال کنید
                      </p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <SmsTemplatesField disabled={saving || !canEdit} />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="smart-popup" className="overflow-hidden rounded-xl border px-4">
                <AccordionTrigger className="text-right hover:no-underline">
                  <div className="flex items-center gap-3">
                    <Sparkles aria-hidden="true" className="size-5 shrink-0 text-primary" />
                    <span className="font-bold">پاپ‌آپ هوشمند</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <SmartPopupField disabled={saving || !canEdit} />
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <Separator />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <AdminSubmitButton
                submitting={saving}
                disabled={!canEdit}
                startIcon={saving ? <LoaderCircle className="animate-spin" /> : null}
              >
                ذخیره تغییرات
              </AdminSubmitButton>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={handleReset}
              >
                <RotateCcw aria-hidden="true" />
                بازنشانی
              </Button>
            </div>
          </div>
        </Form>
      </CardContent>
    </Card>
  );
}
