'use client';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Undo2 } from 'lucide-react';
import { SeoAdminHeader } from './components/SeoAdminHeader';
import { SeoAssistantPanel } from './components/SeoAssistantPanel';
import { SeoOverviewPanels } from './components/SeoOverviewPanels';
import {
  DuplicatesPanel,
  GuardrailsPanel,
  SearchConsolePanel,
  WebVitalsPanel,
} from './components/SeoDiagnosticsPanels';
import { useSeoAdminData } from './hooks/useSeoAdminData';

type GscDashboard = {
  configured: boolean;
  proxy?: {
    configured: boolean;
    supported: boolean;
    source?: string;
    protocol?: string;
    requiresExternalXray?: boolean;
    message?: string;
  };
  lastSyncedAt?: string;
  totals: { clicks: number; impressions: number; pages: number };
  indexing: { indexed: number; notIndexed: number; error: number; unknown: number };
  opportunities: Array<{
    slug: string;
    query: string;
    position: number;
    impressions: number;
    clicks: number;
  }>;
};
type Dashboard = {
  totalEntities: number;
  averageScore: number;
  byType: Array<{ type: string; count: number; averageScore: number }>;
  distribution: { good: number; medium: number; poor: number };
  autoManaged: number;
  recentTasks: number;
  gsc?: GscDashboard | null;
};
type Task = {
  _id: string;
  slug: string;
  entityType: string;
  entityTitle?: string;
  status: string;
  scoreBefore?: number;
  scoreAfter?: number;
  keywords?: string[];
  error?: string;
  createdAt: string;
};
type Keyword = { _id: string; term: string; kind: string; score: number; occasion?: string };
type Suggestion = {
  _id: string;
  slug: string;
  entityTitle?: string;
  entityType: string;
  note?: string;
  after?: { content?: string };
};
type Landing = {
  _id: string;
  slug: string;
  entityTitle?: string;
  note?: string;
  status: string;
};
type SearchMetricRow = {
  slug: string;
  url?: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  indexState: string;
  indexDetail?: string;
  topQueries: Array<{ query: string; clicks: number; impressions: number; position: number }>;
  syncedAt?: string;
};
type SearchMetrics = {
  topPages: SearchMetricRow[];
  lowCtrPages: SearchMetricRow[];
  indexingIssues: SearchMetricRow[];
  stalePages: SearchMetricRow[];
};
type RouteVitals = {
  route: string;
  metrics: Record<string, { value: number; samples: number; poorRatio: number }>;
  samples: number;
  poor: boolean;
};
type DuplicateMeta = {
  duplicateTitleGroups: number;
  duplicateDescriptionGroups: number;
  affectedPages: number;
  groups: Array<{
    field: 'title' | 'description';
    value: string;
    pages: Array<{ slug: string; type: string; title: string }>;
  }>;
};
type GuardrailReport = {
  thinContent: Array<{ slug: string; type: string; title: string; contentLength: number }>;
  wrongNoindex: Array<{
    slug: string;
    type: string;
    title: string;
    impressions: number;
    indexState: string;
  }>;
  cannibalization: Array<{
    query: string;
    totalImpressions: number;
    pages: Array<{ slug: string; clicks: number; impressions: number; position: number }>;
  }>;
};
type AutomationReport = Record<string, unknown>;

const typeLabels: Record<string, string> = {
  product: 'محصول',
  category: 'دسته‌بندی',
  page: 'صفحه',
  blog: 'مقاله',
};
const statusLabels: Record<
  string,
  { label: string; color: 'success' | 'error' | 'default' | 'warning' }
> = {
  applied: { label: 'اعمال‌شده', color: 'success' },
  reverted: { label: 'بازگردانده', color: 'default' },
  failed: { label: 'ناموفق', color: 'error' },
  skipped: { label: 'رد شده', color: 'warning' },
};

const fmt = new Intl.NumberFormat('fa-IR');

function pct(value: number) {
  return `${fmt.format(Math.round(value * 1000) / 10)}٪`;
}

function dateLabel(value?: string) {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function num(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function obj(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

type ReportLine = { label: string; value: string; tone: 'ok' | 'warn' | 'error' | 'muted' };

/** Turn the raw automation response into human-readable Persian status lines. */
function summarizeReport(report: AutomationReport): ReportLine[] {
  const lines: ReportLine[] = [];

  const gsc = obj(report.gsc);
  if (gsc) {
    if (gsc.configured === false) {
      lines.push({
        label: 'Search Console',
        value: 'متصل نشده — JSON سرویس‌اکانت را در تنظیمات سئو وارد کنید.',
        tone: 'warn',
      });
    } else if (gsc.error) {
      lines.push({ label: 'Search Console', value: `خطا: ${String(gsc.error)}`, tone: 'error' });
    } else {
      const pages = num(gsc.pages) ?? 0;
      const upserted = num(gsc.upserted) ?? 0;
      lines.push({
        label: 'Search Console',
        value: `${fmt.format(pages)} صفحه از گوگل خوانده و ${fmt.format(upserted)} مورد ذخیره شد.`,
        tone: 'ok',
      });
    }
  }

  const trends = obj(report.trends);
  if (trends) {
    const written = num(trends.written) ?? 0;
    const expired = num(trends.expired) ?? 0;
    lines.push({
      label: 'ترندها',
      value: `${fmt.format(written)} کلمه کلیدی جدید، ${fmt.format(expired)} منقضی‌شده.`,
      tone: written > 0 ? 'ok' : 'muted',
    });
  }

  const indexing = obj(report.indexing);
  if (indexing) {
    const inspected = num(indexing.inspected) ?? 0;
    lines.push({
      label: 'بررسی ایندکس',
      value: indexing.error
        ? `${fmt.format(inspected)} URL بررسی شد، خطا: ${String(indexing.error)}`
        : `${fmt.format(inspected)} URL وضعیت ایندکس بررسی شد.`,
      tone: indexing.error ? 'warn' : 'ok',
    });
  }

  const submitted = obj(report.submitted);
  if (submitted) {
    lines.push({
      label: 'Sitemap',
      value: submitted.submitted
        ? 'به گوگل ارسال شد.'
        : `ارسال نشد${submitted.error ? `: ${String(submitted.error)}` : '.'}`,
      tone: submitted.submitted ? 'ok' : 'warn',
    });
  }

  const outcomes = obj(report.outcomes);
  if (outcomes) {
    const reverted = num(outcomes.reverted) ?? 0;
    const evaluated = num(outcomes.evaluated) ?? 0;
    lines.push({
      label: 'بازخورد CTR',
      value: `${fmt.format(evaluated)} تغییر ارزیابی شد، ${fmt.format(reverted)} مورد به‌دلیل افت کلیک بازگردانده شد.`,
      tone: reverted > 0 ? 'warn' : 'ok',
    });
  }

  const summary = obj(report.summary);
  if (summary) {
    const optimized = num(summary.optimized) ?? num(summary.applied) ?? 0;
    const processed = num(summary.processed) ?? num(summary.scanned);
    const notified = num(summary.indexingNotified) ?? 0;
    lines.push({
      label: 'بهینه‌سازی متادیتا',
      value:
        `${fmt.format(optimized)} صفحه به‌صورت خودکار بهینه شد` +
        `${processed != null ? ` (از ${fmt.format(processed)} بررسی‌شده)` : ''}` +
        `${notified > 0 ? ` · ${fmt.format(notified)} صفحه برای ایندکس مجدد به گوگل اعلام شد` : ''}.`,
      tone: 'ok',
    });
  }

  const suggestions = obj(report.suggestions);
  if (suggestions) {
    const created = num(suggestions.generated) ?? num(suggestions.created) ?? 0;
    lines.push({
      label: 'پیشنهاد بازنویسی متن',
      value: `${fmt.format(created)} پیشنهاد برای تأیید ادمین ساخته شد.`,
      tone: created > 0 ? 'warn' : 'muted',
    });
  }

  const faq = obj(report.faq);
  if (faq) {
    const created = num(faq.generated) ?? num(faq.created) ?? 0;
    lines.push({
      label: 'پیشنهاد FAQ',
      value: `${fmt.format(created)} پرسش‌وپاسخ پیشنهاد شد.`,
      tone: created > 0 ? 'warn' : 'muted',
    });
  }

  const noindex = obj(report.noindex);
  if (noindex) {
    const created = num(noindex.generated) ?? num(noindex.created) ?? 0;
    lines.push({
      label: 'پیشنهاد noindex',
      value: `${fmt.format(created)} صفحه کم‌بازده برای noindex پیشنهاد شد.`,
      tone: created > 0 ? 'warn' : 'muted',
    });
  }

  const landings = obj(report.landings);
  const opportunityLandings = obj(report.opportunityLandings);
  const landingCreated = (num(landings?.created) ?? 0) + (num(opportunityLandings?.created) ?? 0);
  if (landings || opportunityLandings) {
    lines.push({
      label: 'صفحات فرود',
      value: `${fmt.format(landingCreated)} صفحه فرود جدید (مناسبتی + فرصت رتبه) ساخته شد.`,
      tone: landingCreated > 0 ? 'ok' : 'muted',
    });
  }

  const health = obj(report.health);
  if (health) {
    const reasons = Array.isArray(health.reasons) ? (health.reasons as unknown[]).map(String) : [];
    const alerted = health.alerted === true || reasons.length > 0;
    lines.push({
      label: 'سلامت سئو',
      value: alerted
        ? `هشدار: ${reasons.join('، ') || 'افت سلامت سئو شناسایی شد'}.`
        : 'بدون هشدار جدید.',
      tone: alerted ? 'warn' : 'ok',
    });
  }

  const selfHeal = obj(report.selfHeal);
  if (selfHeal) {
    const acts = Array.isArray(selfHeal.actions) ? (selfHeal.actions as unknown[]).map(String) : [];
    if (acts.length) {
      lines.push({
        label: 'ترمیم خودکار',
        value: `سیستم خودش اقدام کرد: ${acts.join('؛ ')}.`,
        tone: 'ok',
      });
    }
  }

  return lines;
}

const reportToneClass: Record<ReportLine['tone'], string> = {
  ok: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  warn: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  error: 'border-destructive/30 bg-destructive/10 text-destructive',
  muted: 'border-border bg-muted text-muted-foreground',
};

const taskStatusClass: Record<string, string> = {
  success: reportToneClass.ok,
  warning: reportToneClass.warn,
  error: reportToneClass.error,
  default: reportToneClass.muted,
};

function AutomationReportPanel({ report }: { report: AutomationReport | null }) {
  if (!report) return null;
  const lines = summarizeReport(report);
  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="space-y-3 p-4">
        <h2 className="font-extrabold">گزارش آخرین عملیات</h2>
        {lines.length > 0 ? (
          <div className="space-y-2">
            {lines.map((line) => (
              <div key={line.label} className="flex flex-wrap items-center justify-between gap-2">
                <Badge
                  variant="outline"
                  className={`min-w-[130px] justify-center ${reportToneClass[line.tone]}`}
                >
                  {line.label}
                </Badge>
                <p className="min-w-0 flex-1 text-sm leading-6">{line.value}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            عملیات اجرا شد اما گزارش قابل‌نمایشی برنگرداند.
          </p>
        )}
        <details className="text-sm">
          <summary className="cursor-pointer text-xs text-muted-foreground">
            نمایش جزئیات خام (JSON)
          </summary>
          <pre
            dir="ltr"
            className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-xs"
          >
            {JSON.stringify(report, null, 2)}
          </pre>
        </details>
      </CardContent>
    </Card>
  );
}

function KeywordsPanel({ keywords }: { keywords: Keyword[] }) {
  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="space-y-3 p-4">
        <h2 className="font-extrabold">کلمات کلیدی ترند فعال ({fmt.format(keywords.length)})</h2>
        {keywords.length ? (
          <div className="flex flex-wrap gap-2">
            {keywords.slice(0, 40).map((k) => (
              <Badge
                key={k._id}
                variant={k.kind === 'occasion' || k.kind === 'seasonal' ? 'secondary' : 'outline'}
              >
                {k.occasion ? `${k.term} · ${k.occasion}` : k.term}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            هنوز کلمه‌ای ثبت نشده — «بروزرسانی ترندها» را بزنید.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function TasksTable({
  tasks,
  loading,
  busy,
  onRevert,
}: {
  tasks: Task[];
  loading: boolean;
  busy: string | null;
  onRevert: (id: string) => void;
}) {
  return (
    <Card className="gap-0 overflow-hidden rounded-xl py-0 shadow-none">
      <h2 className="px-4 pb-3 pt-4 font-extrabold">اقدامات اخیر موتور</h2>
      <Table className="min-w-[760px]">
        <caption className="sr-only">اقدامات اخیر موتور سئو</caption>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>صفحه</TableHead>
            <TableHead>نوع</TableHead>
            <TableHead>امتیاز</TableHead>
            <TableHead>وضعیت</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.map((task) => (
            <TableRow key={task._id}>
              <TableCell>
                <p className="text-sm font-bold">{task.entityTitle || task.slug}</p>
                <p className="text-xs text-muted-foreground" dir="ltr">
                  {task.slug}
                </p>
                {task.error ? <p className="text-xs text-destructive">{task.error}</p> : null}
              </TableCell>
              <TableCell>{typeLabels[task.entityType] ?? task.entityType}</TableCell>
              <TableCell dir="ltr">
                {task.scoreBefore ?? '-'} → {task.scoreAfter ?? '-'}
              </TableCell>
              <TableCell>
                <Badge
                  variant="outline"
                  className={taskStatusClass[statusLabels[task.status]?.color ?? 'default']}
                >
                  {statusLabels[task.status]?.label ?? task.status}
                </Badge>
              </TableCell>
              <TableCell className="text-left">
                {task.status === 'applied' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => onRevert(task._id)}
                  >
                    <Undo2 aria-hidden="true" className="size-4" />
                    بازگردانی
                  </Button>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
          {!tasks.length && !loading ? (
            <TableRow>
              <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                هنوز اقدامی ثبت نشده است.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </Card>
  );
}

function SuggestionsPanel({
  items,
  busy,
  onApply,
}: {
  items: Suggestion[];
  busy: string | null;
  onApply: (id: string) => void;
}) {
  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="space-y-3 p-4">
        <h2 className="font-extrabold">پیشنهادهای بازنویسی متن ({fmt.format(items.length)})</h2>
        {items.length ? (
          <div className="space-y-3">
            {items.map((s) => (
              <Card key={s._id} className="gap-0 rounded-lg py-0 shadow-none">
                <CardContent className="space-y-3 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold">
                        {typeLabels[s.entityType] ?? s.entityType}: {s.entityTitle || s.slug}
                      </p>
                      {s.note ? (
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">{s.note}</p>
                      ) : null}
                    </div>
                    <Button
                      size="sm"
                      variant="default"
                      className="bg-emerald-700 text-white hover:bg-emerald-800"
                      disabled={busy !== null}
                      onClick={() => onApply(s._id)}
                    >
                      تأیید و اعمال
                    </Button>
                  </div>
                  {s.after?.content ? (
                    <div
                      className="max-h-36 overflow-auto rounded-md bg-muted p-3 text-xs"
                      dangerouslySetInnerHTML={{ __html: s.after.content }}
                    />
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            پیشنهادی در صف نیست — «تولید پیشنهاد» را بزنید.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function landingStatusUi(status: string): {
  label: string;
  color: 'success' | 'warning' | 'default' | 'error';
} {
  if (status === 'suggested') return { label: 'در انتظار تأیید', color: 'warning' };
  if (status === 'reverted') return { label: 'بایگانی', color: 'default' };
  if (status === 'failed') return { label: 'ناموفق', color: 'error' };
  return { label: 'منتشر شده', color: 'success' };
}

function LandingPanel({
  items,
  busy,
  onApply,
}: {
  items: Landing[];
  busy: string | null;
  onApply: (id: string) => void;
}) {
  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="space-y-3 p-4">
        <h2 className="font-extrabold">صفحات فرود مناسبتی ({fmt.format(items.length)})</h2>
        {items.length ? (
          <div className="space-y-2">
            {items.map((landing) => {
              const status = landingStatusUi(landing.status);
              const statusTone =
                status.color === 'success'
                  ? reportToneClass.ok
                  : status.color === 'warning'
                    ? reportToneClass.warn
                    : status.color === 'error'
                      ? reportToneClass.error
                      : reportToneClass.muted;

              return (
                <div
                  key={landing._id}
                  className="flex flex-col justify-between gap-3 border-b pb-3 last:border-b-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <p className="min-w-0 text-sm leading-6">
                    {landing.note ? `${landing.note} — ` : ''}
                    {landing.entityTitle || landing.slug}
                  </p>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {landing.status === 'suggested' ? (
                      <Button
                        size="sm"
                        variant="default"
                        className="bg-emerald-700 text-white hover:bg-emerald-800"
                        disabled={busy !== null}
                        onClick={() => onApply(landing._id)}
                      >
                        تأیید و انتشار
                      </Button>
                    ) : null}
                    <Badge variant="outline" className={statusTone}>
                      {status.label}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm leading-7 text-muted-foreground">
            صفحه‌ای ساخته نشده — «ساخت صفحه فرود» را بزنید. صفحات پس از کنترل کیفیت به‌صورت draft
            ساخته می‌شوند و بعد از تأیید منتشر می‌شوند.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default function SeoAdminView() {
  const {
    dashboard,
    tasks,
    keywords,
    suggestions,
    landings,
    metrics,
    vitals,
    duplicates,
    guardrails,
    lastReport,
    loading,
    busy,
    error,
    load,
    action,
    runFullAutomation,
  } = useSeoAdminData();

  return (
    <main className="space-y-6 p-4 sm:p-6" dir="rtl">
      <SeoAdminHeader
        loading={loading}
        busy={busy}
        onLoad={() => void load()}
        onAction={(key, url, body) => void action({ key, url, body })}
        onFullAutomation={() => void runFullAutomation()}
      />

      {error ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/10 text-destructive">
          {error}
        </Alert>
      ) : null}
      {loading ? (
        <div
          role="progressbar"
          aria-label="در حال بارگذاری داده‌های SEO"
          aria-valuetext="در حال بارگذاری"
          className="h-1 w-full overflow-hidden rounded-full bg-primary/15"
        >
          <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
        </div>
      ) : null}

      {dashboard && <SeoOverviewPanels dashboard={dashboard} />}
      <SeoAssistantPanel onAfterAction={() => void load()} />
      <AutomationReportPanel report={lastReport} />
      <SearchConsolePanel metrics={metrics} />
      <WebVitalsPanel rows={vitals} />
      <DuplicatesPanel data={duplicates} />
      <GuardrailsPanel data={guardrails} />
      <KeywordsPanel keywords={keywords} />
      <SuggestionsPanel
        items={suggestions}
        busy={busy}
        onApply={(id) => void action({ key: id, url: `/api/admin/seo/suggestions/${id}/apply` })}
      />
      <LandingPanel
        items={landings}
        busy={busy}
        onApply={(id) => void action({ key: id, url: `/api/admin/seo/suggestions/${id}/apply` })}
      />
      <TasksTable
        tasks={tasks}
        loading={loading}
        busy={busy}
        onRevert={(id) => void action({ key: id, url: `/api/admin/seo/tasks/${id}/revert` })}
      />
    </main>
  );
}
