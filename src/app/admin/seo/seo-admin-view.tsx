'use client';

import {
  TableContainer,
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { UndoRounded } from '@mui/icons-material';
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

const indexStateLabels: Record<
  string,
  { label: string; color: 'success' | 'warning' | 'error' | 'default' }
> = {
  indexed: { label: 'ایندکس‌شده', color: 'success' },
  crawled_not_indexed: { label: 'Crawled / ایندکس نشده', color: 'warning' },
  discovered_not_indexed: { label: 'Discovered / ایندکس نشده', color: 'warning' },
  excluded: { label: 'Excluded', color: 'default' },
  error: { label: 'خطا', color: 'error' },
  unknown: { label: 'نامشخص', color: 'default' },
};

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

const toneColor: Record<ReportLine['tone'], 'success' | 'warning' | 'error' | 'default'> = {
  ok: 'success',
  warn: 'warning',
  error: 'error',
  muted: 'default',
};

function AutomationReportPanel({ report }: { report: AutomationReport | null }) {
  if (!report) return null;
  const lines = summarizeReport(report);
  return (
    <Paper sx={{ p: 2 }}>
      <Typography fontWeight={900} mb={1}>
        گزارش آخرین عملیات
      </Typography>
      {lines.length > 0 ? (
        <Stack spacing={1}>
          {lines.map((line) => (
            <Stack
              key={line.label}
              direction="row"
              gap={1}
              alignItems="center"
              justifyContent="space-between"
              flexWrap="wrap"
            >
              <Chip
                size="small"
                color={toneColor[line.tone]}
                label={line.label}
                sx={{ minWidth: 130 }}
              />
              <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                {line.value}
              </Typography>
            </Stack>
          ))}
        </Stack>
      ) : (
        <Typography color="text.secondary" variant="body2">
          عملیات اجرا شد اما گزارش قابل‌نمایشی برنگرداند.
        </Typography>
      )}
      <Box component="details" sx={{ mt: 1.5 }}>
        <Box component="summary" sx={{ cursor: 'pointer', fontSize: 12, color: 'text.secondary' }}>
          نمایش جزئیات خام (JSON)
        </Box>
        <Box
          component="pre"
          dir="ltr"
          sx={{
            m: 0,
            mt: 1,
            p: 1.5,
            maxHeight: 320,
            overflow: 'auto',
            bgcolor: 'action.hover',
            borderRadius: 1,
            fontSize: 12,
            whiteSpace: 'pre-wrap',
          }}
        >
          {JSON.stringify(report, null, 2)}
        </Box>
      </Box>
    </Paper>
  );
}

function KeywordsPanel({ keywords }: { keywords: Keyword[] }) {
  return (
    <Paper sx={{ p: 2 }}>
      <Typography fontWeight={900} mb={1}>
        کلمات کلیدی ترند فعال ({fmt.format(keywords.length)})
      </Typography>
      {keywords.length ? (
        <Stack direction="row" gap={1} flexWrap="wrap">
          {keywords.slice(0, 40).map((k) => (
            <Chip
              key={k._id}
              size="small"
              color={k.kind === 'occasion' || k.kind === 'seasonal' ? 'secondary' : 'default'}
              label={k.occasion ? `${k.term} · ${k.occasion}` : k.term}
            />
          ))}
        </Stack>
      ) : (
        <Typography color="text.secondary" variant="body2">
          هنوز کلمه‌ای ثبت نشده — «بروزرسانی ترندها» را بزنید.
        </Typography>
      )}
    </Paper>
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
    <Paper sx={{ overflow: 'hidden' }}>
      <Typography fontWeight={900} sx={{ p: 2, pb: 1 }}>
        اقدامات اخیر موتور
      </Typography>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>صفحه</TableCell>
              <TableCell>نوع</TableCell>
              <TableCell>امتیاز</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {tasks.map((task) => (
              <TableRow key={task._id} hover>
                <TableCell>
                  <Typography variant="body2" fontWeight={700}>
                    {task.entityTitle || task.slug}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" dir="ltr">
                    {task.slug}
                  </Typography>
                  {task.error && (
                    <Typography variant="caption" color="error.main" display="block">
                      {task.error}
                    </Typography>
                  )}
                </TableCell>
                <TableCell>{typeLabels[task.entityType] ?? task.entityType}</TableCell>
                <TableCell dir="ltr">
                  {task.scoreBefore ?? '-'} → {task.scoreAfter ?? '-'}
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={statusLabels[task.status]?.color ?? 'default'}
                    label={statusLabels[task.status]?.label ?? task.status}
                  />
                </TableCell>
                <TableCell align="left">
                  {task.status === 'applied' && (
                    <Button
                      size="small"
                      startIcon={<UndoRounded />}
                      disabled={busy !== null}
                      onClick={() => onRevert(task._id)}
                    >
                      بازگردانی
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!tasks.length && !loading && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography color="text.secondary" variant="body2" sx={{ py: 2 }}>
                    هنوز اقدامی ثبت نشده است.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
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
    <Paper sx={{ p: 2 }}>
      <Typography fontWeight={900} mb={1}>
        پیشنهادهای بازنویسی متن ({fmt.format(items.length)})
      </Typography>
      {items.length ? (
        <Stack spacing={1.5}>
          {items.map((s) => (
            <Paper key={s._id} variant="outlined" sx={{ p: 1.5 }}>
              <Stack direction="row" justifyContent="space-between" gap={1} flexWrap="wrap">
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={700}>
                    {typeLabels[s.entityType] ?? s.entityType}: {s.entityTitle || s.slug}
                  </Typography>
                  {s.note && (
                    <Typography variant="caption" color="text.secondary">
                      {s.note}
                    </Typography>
                  )}
                </Box>
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  disabled={busy !== null}
                  onClick={() => onApply(s._id)}
                >
                  تأیید و اعمال
                </Button>
              </Stack>
              {s.after?.content && (
                <Box
                  sx={{
                    mt: 1,
                    p: 1,
                    maxHeight: 140,
                    overflow: 'auto',
                    bgcolor: 'action.hover',
                    borderRadius: 1,
                    fontSize: 12,
                  }}
                  dangerouslySetInnerHTML={{ __html: s.after.content }}
                />
              )}
            </Paper>
          ))}
        </Stack>
      ) : (
        <Typography color="text.secondary" variant="body2">
          پیشنهادی در صف نیست — «تولید پیشنهاد» را بزنید.
        </Typography>
      )}
    </Paper>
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
    <Paper sx={{ p: 2 }}>
      <Typography fontWeight={900} mb={1}>
        صفحات فرود مناسبتی ({fmt.format(items.length)})
      </Typography>
      {items.length ? (
        <Stack spacing={1}>
          {items.map((l) => (
            <Stack key={l._id} direction="row" justifyContent="space-between" gap={1}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2">
                  {l.note ? `${l.note} — ` : ''}
                  {l.entityTitle || l.slug}
                </Typography>
              </Box>
              <Stack direction="row" gap={1} alignItems="center">
                {l.status === 'suggested' && (
                  <Button
                    size="small"
                    variant="contained"
                    color="success"
                    disabled={busy !== null}
                    onClick={() => onApply(l._id)}
                  >
                    تأیید و انتشار
                  </Button>
                )}
                <Chip
                  size="small"
                  label={landingStatusUi(l.status).label}
                  color={landingStatusUi(l.status).color}
                />
              </Stack>
            </Stack>
          ))}
        </Stack>
      ) : (
        <Typography color="text.secondary" variant="body2">
          صفحه‌ای ساخته نشده — «ساخت صفحه فرود» را بزنید. صفحات پس از کنترل کیفیت به‌صورت draft
          ساخته می‌شوند و بعد از تأیید منتشر می‌شوند.
        </Typography>
      )}
    </Paper>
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
    <Stack spacing={3} dir="rtl" sx={{ p: { xs: 2, md: 3 } }}>
      <SeoAdminHeader
        loading={loading}
        busy={busy}
        onLoad={() => void load()}
        onAction={(key, url, body) => void action({ key, url, body })}
        onFullAutomation={() => void runFullAutomation()}
      />

      {error && <Alert severity="error">{error}</Alert>}
      {loading && <LinearProgress />}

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
    </Stack>
  );
}
