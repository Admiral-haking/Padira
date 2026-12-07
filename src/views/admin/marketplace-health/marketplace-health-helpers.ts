import { axiosRequest } from '@/utils/axios-request';
import { CheckCircleRounded, ErrorRounded, ReportProblemRounded } from '@mui/icons-material';
import type {
  MarketplaceHealthResponse,
  MarketplaceHealthItem,
} from '@/services/marketplace/health';

export const numberFormatter = new Intl.NumberFormat('fa-IR');
export const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export type ApiResponse = {
  data: MarketplaceHealthResponse;
};

export type SyncJobItem = {
  id: string;
  _id?: string;
  dedupeKey?: string;
  type:
    | 'orders-from-services'
    | 'stock-from-services'
    | 'stock-to-services'
    | 'basalaam-bulk-republish'
    | 'basalaam-bulk-archive';
  status:
    | 'queued'
    | 'running'
    | 'succeeded'
    | 'partial'
    | 'pending_reconciliation'
    | 'timeout_unknown'
    | 'failed'
    | 'cancelled';
  attempts: number;
  maxAttempts: number;
  lane?: string;
  priority?: number;
  workerId?: string;
  lockedAt?: string | null;
  leaseUntil?: string | null;
  interruptions?: number;
  runAfter: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs?: number | null;
  result?: {
    pushedVariants?: number;
    pushed?: { attempted?: number; succeeded?: number; failed?: number };
    reconciled?: { attempted?: number; succeeded?: number; failed?: number };
    orders?: {
      services?: {
        succeeded?: number;
        failed?: number;
        details?: Array<{ index?: number; status?: string; error?: string }>;
      };
    };
  } | null;
  lastError?: string;
  payload?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type SyncJobsResponse = {
  data: {
    jobs: SyncJobItem[];
    counts: Record<string, number>;
  };
};

const SYNC_JOB_STATUSES: readonly SyncJobItem['status'][] = [
  'queued',
  'running',
  'succeeded',
  'partial',
  'pending_reconciliation',
  'timeout_unknown',
  'failed',
  'cancelled',
];

export function normalizeSyncJob(raw: Record<string, unknown>): SyncJobItem {
  const rawStatus = String(raw.status ?? 'failed') as SyncJobItem['status'];
  return {
    ...raw,
    id: String(raw.id ?? raw._id ?? ''),
    status: SYNC_JOB_STATUSES.includes(rawStatus) ? rawStatus : 'failed',
    attempts: Number(raw.attempts ?? 0),
    maxAttempts: Number(raw.maxAttempts ?? 0),
    runAfter: (raw.runAfter as string | null | undefined) ?? null,
    startedAt: (raw.startedAt as string | null | undefined) ?? null,
    finishedAt: (raw.finishedAt as string | null | undefined) ?? null,
    createdAt: String(raw.createdAt ?? ''),
    updatedAt: String(raw.updatedAt ?? ''),
  } as SyncJobItem;
}

// colorKey is a MUI palette key; styling reads --mui-palette-<colorKey>-* below.
export type PaletteColorKey = 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error';
export const colorVar = (key: PaletteColorKey) => `var(--mui-palette-${key}-main)`;
export const colorAlpha = (key: PaletteColorKey, opacity: number) =>
  `rgba(var(--mui-palette-${key}-mainChannel) / ${opacity})`;

export const statusMeta = {
  healthy: {
    label: 'سالم',
    colorKey: 'success',
    icon: CheckCircleRounded,
  },
  warning: {
    label: 'نیازمند توجه',
    colorKey: 'warning',
    icon: ReportProblemRounded,
  },
  critical: {
    label: 'بحرانی',
    colorKey: 'error',
    icon: ErrorRounded,
  },
} satisfies Record<
  MarketplaceHealthItem['status'],
  { label: string; colorKey: PaletteColorKey; icon: typeof CheckCircleRounded }
>;

export const syncStatusMeta = {
  queued: { label: 'در صف', colorKey: 'info' },
  running: { label: 'در حال اجرا', colorKey: 'warning' },
  succeeded: { label: 'موفق', colorKey: 'success' },
  partial: { label: 'ناقص', colorKey: 'warning' },
  pending_reconciliation: { label: 'نیازمند تطبیق', colorKey: 'warning' },
  timeout_unknown: { label: 'نتیجه نامشخص؛ بررسی مجدد', colorKey: 'warning' },
  failed: { label: 'ناموفق', colorKey: 'error' },
  cancelled: { label: 'لغوشده', colorKey: 'info' },
} satisfies Record<SyncJobItem['status'], { label: string; colorKey: PaletteColorKey }>;

export async function fetcher(url: string): Promise<ApiResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || 'دریافت وضعیت مارکت‌پلیس‌ها ناموفق بود.');
  }
  return response.json() as Promise<ApiResponse>;
}

export async function fetchSyncJobs(url: string): Promise<SyncJobsResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || 'دریافت وضعیت صف همگام‌سازی ناموفق بود.');
  }
  const body = (await response.json()) as {
    data?: { jobs?: Array<Record<string, unknown>>; counts?: Record<string, number> };
  };
  const rawJobs = body.data?.jobs ?? [];
  return {
    data: {
      counts: body.data?.counts ?? {},
      jobs: rawJobs.map(normalizeSyncJob),
    },
  };
}

export function formatDate(value: string | null) {
  if (!value) return 'ثبت نشده';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'نامشخص';
  return dateFormatter.format(date);
}

export function formatDuration(ms: number) {
  if (ms < 1000) return `${numberFormatter.format(ms)} میلی‌ثانیه`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${numberFormatter.format(Math.round(seconds))} ثانیه`;
  const minutes = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);
  return rem
    ? `${numberFormatter.format(minutes)} دقیقه ${numberFormatter.format(rem)} ثانیه`
    : `${numberFormatter.format(minutes)} دقیقه`;
}

export function getSyncTypeLabel(type: SyncJobItem['type']) {
  if (type === 'orders-from-services') return 'دریافت سفارش‌ها';
  if (type === 'stock-from-services') return 'خواندن موجودی سرویس‌ها';
  if (type === 'basalaam-bulk-republish') return 'انتشار گروهی باسلام';
  if (type === 'basalaam-bulk-archive') return 'بایگانی گروهی باسلام';
  return 'ارسال موجودی به سرویس‌ها';
}

export function formatSyncJobResult(job: Pick<SyncJobItem, 'result'>) {
  const pushed = job.result?.pushed;
  const reconciled = job.result?.reconciled;
  const orderServices = job.result?.orders?.services;
  const parts: string[] = [];
  if (orderServices && ((orderServices.succeeded ?? 0) > 0 || (orderServices.failed ?? 0) > 0)) {
    parts.push(
      `سرویس‌ها: ${numberFormatter.format(orderServices.succeeded ?? 0)}/${numberFormatter.format((orderServices.succeeded ?? 0) + (orderServices.failed ?? 0))}${(orderServices.failed ?? 0) ? ` (${numberFormatter.format(orderServices.failed ?? 0)} خطا)` : ''}`,
    );
  }
  if (pushed && (pushed.attempted ?? 0) > 0) {
    parts.push(
      `ارسال: ${numberFormatter.format(pushed.succeeded ?? 0)}/${numberFormatter.format(pushed.attempted ?? 0)}${(pushed.failed ?? 0) ? ` (${numberFormatter.format(pushed.failed ?? 0)} خطا)` : ''}`,
    );
  }
  if (reconciled && (reconciled.attempted ?? 0) > 0) {
    parts.push(
      `تطبیق: ${numberFormatter.format(reconciled.succeeded ?? 0)}/${numberFormatter.format(reconciled.attempted ?? 0)}`,
    );
  }
  return parts.join(' • ');
}
