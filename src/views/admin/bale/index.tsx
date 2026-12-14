'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  Send,
  ShieldCheck,
  Users,
  RefreshCw,
  Webhook,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest } from '@/utils/axios-request';

type BaleOverview = {
  config: {
    enabled: boolean;
    token: string;
    adminChatIds: string[];
    seniorAdminChatIds: string[];
    autoRegisterAdmins: boolean;
    sendPhotos: boolean;
    notifyStatusChanges: boolean;
    notifyCancellations: boolean;
    notifyLowStock: boolean;
    dailySummaryEnabled: boolean;
    messageTemplate: string;
  };
  webhook: {
    url?: string;
    pending_update_count?: number;
    last_error_message?: string;
    last_error_date?: number;
  } | null;
  stats: {
    totalLogs: number;
    sentLogs: number;
    failedLogs: number;
    lastSentAt: string | null;
    lastFailedAt: string | null;
  };
  logs: Array<{
    _id: string;
    dedupeKey: string;
    type: string;
    chatId: string;
    status: string;
    attempts: number;
    lastError?: string;
    sentAt?: string | null;
    payloadSummary?: string;
    createdAt?: string | null;
  }>;
};

type BaleLog = BaleOverview['logs'][number];
type FeatureItem = [string, boolean];

const fetcher = async (url: string): Promise<{ data: BaleOverview }> => {
  const res = await axiosRequest(url, { credentials: 'include' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'بارگیری اطلاعات بله ناموفق بود.');
  return json;
};

function formatDate(value?: string | null) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('fa-IR');
}

function statusLabel(value: string) {
  return (
    {
      sent: 'ارسال شد',
      failed: 'ناموفق',
      sending: 'در حال ارسال',
    }[value] ||
    value ||
    'نامشخص'
  );
}

function typeLabel(value: string) {
  return (
    {
      purchase: 'خرید',
      marketplace_purchase: 'خرید مارکت‌پلیس',
      invoice_status: 'وضعیت سفارش',
      invoice_progress: 'مرحله سفارش',
      low_stock: 'کمبود موجودی',
      daily_summary: 'خلاصه روزانه',
      manual: 'ارسال دستی',
    }[value] ||
    value ||
    'اعلان'
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {typeof value === 'number' ? value.toLocaleString('fa-IR') : value}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function BaleHeader({ isValidating, onRefresh }: { isValidating: boolean; onRefresh: () => void }) {
  return (
    <Card className="overflow-hidden border-primary/15 bg-gradient-to-l from-primary/5 to-card">
      <CardContent className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-7">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-semibold tracking-wide text-primary">مرکز کنترل ربات بله</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">مدیریت ربات بله</h1>
          <p className="text-sm leading-7 text-muted-foreground">
            وضعیت اتصال، وبهوک، قابلیت‌ها، ارسال دستی و گزارش‌های ربات بله را از اینجا مدیریت کنید.
            دستورهای <bdi>/help</bdi>، <bdi>/chatid</bdi>، <bdi>/status</bdi> و <bdi>/summary</bdi>{' '}
            نیز در دسترس هستند.
          </p>
        </div>
        <Button type="button" onClick={onRefresh} disabled={isValidating} className="shrink-0">
          {isValidating ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <RefreshCw aria-hidden="true" />
          )}
          به‌روزرسانی
        </Button>
      </CardContent>
    </Card>
  );
}

function BaleLoadState({ error, isLoading }: { error: unknown; isLoading: boolean }) {
  return (
    <>
      {isLoading ? (
        <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-primary" />
          در حال دریافت اطلاعات بله…
        </div>
      ) : null}
      {error ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          {error instanceof Error ? error.message : 'خطا در بارگیری بله'}
        </Alert>
      ) : null}
    </>
  );
}

function BaleStatsGrid({ overview }: { overview: BaleOverview }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <StatCard
        icon={<ShieldCheck aria-hidden="true" className="size-5" />}
        label="ادمین ارشد"
        value={overview.config.seniorAdminChatIds.length}
      />
      <StatCard
        icon={<Users aria-hidden="true" className="size-5" />}
        label="چت ادمین"
        value={overview.config.adminChatIds.length}
      />
      <StatCard
        icon={<CheckCircle2 aria-hidden="true" className="size-5" />}
        label="ارسال موفق"
        value={overview.stats.sentLogs}
      />
      <StatCard
        icon={<CircleAlert aria-hidden="true" className="size-5" />}
        label="ارسال ناموفق"
        value={overview.stats.failedLogs}
      />
      <StatCard
        icon={<Webhook aria-hidden="true" className="size-5" />}
        label="صف وبهوک"
        value={Number(overview.webhook?.pending_update_count ?? 0)}
      />
    </div>
  );
}

function BaleOperationsGrid({
  chatId,
  featureItems,
  onSendSummary,
  onChatIdChange,
  onManualSend,
  onRegisterWebhook,
  onTestBot,
  onTextChange,
  overview,
  sending,
  sendingSummary,
  settingWebhook,
  testing,
  text,
}: {
  chatId: string;
  featureItems: FeatureItem[];
  onSendSummary: () => void;
  onChatIdChange: (value: string) => void;
  onManualSend: () => void;
  onRegisterWebhook: () => void;
  onTestBot: () => void;
  onTextChange: (value: string) => void;
  overview: BaleOverview;
  sending: boolean;
  sendingSummary: boolean;
  settingWebhook: boolean;
  testing: boolean;
  text: string;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <BaleStatusPanel
        featureItems={featureItems}
        onRegisterWebhook={onRegisterWebhook}
        onSendSummary={onSendSummary}
        onTestBot={onTestBot}
        overview={overview}
        sendingSummary={sendingSummary}
        settingWebhook={settingWebhook}
        testing={testing}
      />
      <BaleManualSendPanel
        chatId={chatId}
        onChatIdChange={onChatIdChange}
        onManualSend={onManualSend}
        onTextChange={onTextChange}
        sending={sending}
        text={text}
      />
    </div>
  );
}

function BaleStatusPanel({
  featureItems,
  onRegisterWebhook,
  onSendSummary,
  onTestBot,
  overview,
  sendingSummary,
  settingWebhook,
  testing,
}: {
  featureItems: FeatureItem[];
  onRegisterWebhook: () => void;
  onSendSummary: () => void;
  onTestBot: () => void;
  overview: BaleOverview;
  sendingSummary: boolean;
  settingWebhook: boolean;
  testing: boolean;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>وضعیت و قابلیت‌ها</CardTitle>
        <CardDescription>وضعیت اتصال و تنظیم‌های فعلی ربات</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <StatusAlert
          success={Boolean(overview.config.token)}
          label={`توکن: ${overview.config.token ? 'تنظیم شده' : 'تنظیم نشده'}`}
        />
        <StatusAlert
          success={Boolean(overview.webhook?.url)}
          label={`وبهوک: ${overview.webhook?.url || 'ثبت نشده'}`}
          dir="ltr"
        />
        {overview.webhook?.last_error_message ? (
          <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
            {overview.webhook.last_error_message}
          </Alert>
        ) : null}
        <BaleFeatureChips items={featureItems} />
        <BaleActionButtons
          onRegisterWebhook={onRegisterWebhook}
          onSendSummary={onSendSummary}
          onTestBot={onTestBot}
          sendingSummary={sendingSummary}
          settingWebhook={settingWebhook}
          testing={testing}
        />
      </CardContent>
    </Card>
  );
}

function StatusAlert({
  success,
  label,
  dir,
}: {
  success: boolean;
  label: string;
  dir?: 'rtl' | 'ltr';
}) {
  return (
    <div
      dir={dir}
      className={cn(
        'flex items-center gap-2 rounded-lg border px-3 py-2 text-sm',
        success
          ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
          : 'border-amber-200 bg-amber-50 text-amber-950',
      )}
    >
      {success ? (
        <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
      ) : (
        <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
      )}
      <span className="break-all">{label}</span>
    </div>
  );
}

function BaleFeatureChips({ items }: { items: FeatureItem[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(([label, enabled]) => (
        <Badge
          key={label}
          variant={enabled ? 'secondary' : 'outline'}
          className={cn(
            enabled ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'text-muted-foreground',
          )}
        >
          {label}: {enabled ? 'فعال' : 'غیرفعال'}
        </Badge>
      ))}
    </div>
  );
}

function BaleActionButtons({
  onRegisterWebhook,
  onSendSummary,
  onTestBot,
  sendingSummary,
  settingWebhook,
  testing,
}: {
  onRegisterWebhook: () => void;
  onSendSummary: () => void;
  onTestBot: () => void;
  sendingSummary: boolean;
  settingWebhook: boolean;
  testing: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <Button type="button" size="sm" variant="outline" disabled={testing} onClick={onTestBot}>
        {testing ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
        تست ربات
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={settingWebhook}
        onClick={onRegisterWebhook}
      >
        {settingWebhook ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
        ثبت وبهوک
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={sendingSummary}
        onClick={onSendSummary}
      >
        {sendingSummary ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
        ارسال خلاصه
      </Button>
    </div>
  );
}

function BaleManualSendPanel({
  chatId,
  onChatIdChange,
  onManualSend,
  onTextChange,
  sending,
  text,
}: {
  chatId: string;
  onChatIdChange: (value: string) => void;
  onManualSend: () => void;
  onTextChange: (value: string) => void;
  sending: boolean;
  text: string;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>ارسال دستی و هدف‌دار</CardTitle>
        <CardDescription>ارسال به یک چت مشخص یا همهٔ ادمین‌های بله</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="bale-target-chat">چت‌آی‌دی مقصد</Label>
          <Input
            id="bale-target-chat"
            value={chatId}
            onChange={(event) => onChatIdChange(event.target.value)}
            dir="ltr"
            inputMode="numeric"
          />
          <p className="text-xs text-muted-foreground">
            اگر خالی بماند، پیام برای همه ادمین‌های بله فرستاده می‌شود.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="bale-message-text">متن پیام</Label>
          <Textarea
            id="bale-message-text"
            value={text}
            onChange={(event) => onTextChange(event.target.value)}
            rows={6}
            className="min-h-36"
          />
          <p className="text-xs text-muted-foreground">
            برای تست واقعی متن، هشدار یا اطلاع‌رسانی دستی استفاده کنید.
          </p>
        </div>
        <div className="flex justify-end">
          <Button type="button" onClick={onManualSend} disabled={sending}>
            {sending ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Send aria-hidden="true" />
            )}
            ارسال پیام
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function BaleAdminChats({
  chatIds,
  seniorChatIds = [],
}: {
  chatIds: string[];
  seniorChatIds?: string[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>چت‌های ادمین ثبت‌شده</CardTitle>
        <CardDescription>چت‌هایی که اعلان‌های ربات به آن‌ها ارسال می‌شود.</CardDescription>
      </CardHeader>
      <CardContent>
        {chatIds.length ? (
          <div className="flex flex-wrap gap-2">
            {chatIds.map((id) => (
              <Badge key={id} variant="secondary" dir="ltr" className="max-w-full break-all">
                {id}
                {seniorChatIds.includes(id) ? ' · ارشد' : ''}
              </Badge>
            ))}
          </div>
        ) : (
          <Alert className="border-amber-200 bg-amber-50 text-amber-950">
            هنوز هیچ چت ادمینی برای بله ثبت نشده است.
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}

function BaleAdminChatEditor({
  value,
  onChange,
  onAdd,
  saving,
  role,
  onRoleChange,
}: {
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  saving: boolean;
  role: 'admin' | 'senior';
  onRoleChange: (value: 'admin' | 'senior') => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>افزودن ادمین بله</CardTitle>
        <CardDescription>
          چت‌آی‌دی را از دستور <bdi>/chatid</bdi> ربات بله بردارید و اینجا ثبت کنید.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="bale-admin-chat-id">چت‌آی‌دی ادمین</Label>
          <Input
            id="bale-admin-chat-id"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            inputMode="numeric"
            dir="ltr"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bale-admin-role">نقش</Label>
          <Select value={role} onValueChange={(next) => onRoleChange(next as 'admin' | 'senior')}>
            <SelectTrigger id="bale-admin-role">
              <SelectValue placeholder="انتخاب نقش" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="admin">ادمین اعلان‌ها</SelectItem>
              <SelectItem value="senior">ادمین ارشد</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="button" disabled={saving || !value.trim()} onClick={onAdd}>
          {saving ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          ثبت ادمین
        </Button>
      </CardContent>
    </Card>
  );
}

function BaleLogsTable({ logs }: { logs: BaleLog[] }) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader>
        <CardTitle>گزارش ارسال‌ها</CardTitle>
        <CardDescription>آخرین رویدادهای ثبت‌شده برای ربات بله</CardDescription>
      </CardHeader>
      <CardContent className="min-w-0 px-0 sm:px-2">
        {logs.length ? (
          <Table className="min-w-[920px]">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>زمان</TableHead>
                <TableHead>نوع</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>چت</TableHead>
                <TableHead>خلاصه</TableHead>
                <TableHead>تلاش</TableHead>
                <TableHead>خطا</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <BaleLogRow key={log._id} log={log} />
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            هنوز گزارشی از ارسال پیام ثبت نشده است.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function BaleLogRow({ log }: { log: BaleLog }) {
  const sent = log.status === 'sent';
  const failed = log.status === 'failed';

  return (
    <TableRow>
      <TableCell className="whitespace-nowrap">{formatDate(log.createdAt)}</TableCell>
      <TableCell>{typeLabel(log.type)}</TableCell>
      <TableCell>
        <Badge
          variant={sent ? 'secondary' : failed ? 'destructive' : 'outline'}
          className={sent ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : undefined}
        >
          {statusLabel(log.status)}
        </Badge>
      </TableCell>
      <TableCell dir="ltr" className="text-end">
        {log.chatId}
      </TableCell>
      <TableCell className="max-w-[280px] whitespace-normal break-words">
        {log.payloadSummary || log.dedupeKey}
      </TableCell>
      <TableCell className="tabular-nums">
        {Number(log.attempts ?? 0).toLocaleString('fa-IR')}
      </TableCell>
      <TableCell
        className={cn(
          'max-w-[320px] whitespace-normal break-words text-sm',
          log.lastError ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        {log.lastError || '—'}
      </TableCell>
    </TableRow>
  );
}

export default function BaleAdminView() {
  const { data, error, isLoading, isValidating, mutate } = useRequestCache(
    '/api/admin/bale/overview',
    fetcher,
    { refreshInterval: 30_000 },
  );
  const [chatId, setChatId] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [testing, setTesting] = useState(false);
  const [settingWebhook, setSettingWebhook] = useState(false);
  const [sendingSummary, setSendingSummary] = useState(false);
  const [adminChatId, setAdminChatId] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<'admin' | 'senior'>('admin');

  const overview = data?.data;
  const featureItems = useMemo<FeatureItem[]>(
    () =>
      overview
        ? [
            ['اعلان خرید', overview.config.enabled],
            ['ثبت خودکار ادمین', overview.config.autoRegisterAdmins],
            ['ارسال عکس', overview.config.sendPhotos],
            ['تغییر وضعیت سفارش', overview.config.notifyStatusChanges],
            ['لغو و مرجوعی', overview.config.notifyCancellations],
            ['هشدار کمبود موجودی', overview.config.notifyLowStock],
            ['خلاصه روزانه', overview.config.dailySummaryEnabled],
          ]
        : [],
    [overview],
  );

  async function runAction(
    setter: (value: boolean) => void,
    request: () => Promise<Response>,
    successMessage: string,
  ): Promise<boolean> {
    setter(true);
    try {
      const response = await request();
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json?.error || successMessage);
      toast.success(successMessage);
      await mutate();
      return true;
    } catch (actionError) {
      toast.error(actionError instanceof Error ? actionError.message : 'عملیات بله ناموفق بود.');
      return false;
    } finally {
      setter(false);
    }
  }

  async function handleManualSend() {
    if (!text.trim()) {
      toast.error('متن پیام بله خالی است.');
      return;
    }
    await runAction(
      setSending,
      () =>
        axiosRequest('/api/admin/bale/send', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId, text }),
        }),
      'پیام بله ارسال شد.',
    );
  }

  function handleAddAdmin() {
    void runAction(
      setAddingAdmin,
      () =>
        axiosRequest('/api/admin/bale/admins', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId: adminChatId, role: adminRole }),
        }),
      'ادمین بله ثبت شد.',
    ).then((succeeded) => {
      if (succeeded) setAdminChatId('');
    });
  }

  function handleTestBot() {
    void runAction(
      setTesting,
      () =>
        axiosRequest('/api/admin/bale/test', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId: chatId.trim() || undefined }),
        }),
      'تست ربات بله ارسال شد.',
    );
  }

  function handleRegisterWebhook() {
    void runAction(
      setSettingWebhook,
      () => axiosRequest('/api/admin/bale/webhook', { method: 'POST', credentials: 'include' }),
      'وبهوک بله ثبت شد.',
    );
  }

  function handleSendSummary() {
    void runAction(
      setSendingSummary,
      () => axiosRequest('/api/admin/bale/summary', { method: 'POST', credentials: 'include' }),
      'خلاصه فروش امروز ارسال شد.',
    );
  }

  return (
    <main dir="rtl" className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:space-y-6 sm:py-8">
      <BaleHeader isValidating={isValidating} onRefresh={() => void mutate()} />
      <BaleLoadState error={error} isLoading={isLoading} />

      {overview ? (
        <>
          <BaleStatsGrid overview={overview} />
          <BaleOperationsGrid
            chatId={chatId}
            featureItems={featureItems}
            onChatIdChange={setChatId}
            onManualSend={() => void handleManualSend()}
            onRegisterWebhook={handleRegisterWebhook}
            onSendSummary={handleSendSummary}
            onTestBot={handleTestBot}
            onTextChange={setText}
            overview={overview}
            sending={sending}
            sendingSummary={sendingSummary}
            settingWebhook={settingWebhook}
            testing={testing}
            text={text}
          />
          <BaleAdminChats
            chatIds={overview.config.adminChatIds}
            seniorChatIds={overview.config.seniorAdminChatIds}
          />
          <BaleAdminChatEditor
            value={adminChatId}
            onChange={setAdminChatId}
            onAdd={handleAddAdmin}
            saving={addingAdmin}
            role={adminRole}
            onRoleChange={setAdminRole}
          />
          <BaleLogsTable logs={overview.logs} />
        </>
      ) : null}
    </main>
  );
}
