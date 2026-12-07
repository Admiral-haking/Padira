export type ErrorLogLevel = 'error' | 'warning' | 'info' | 'success' | 'debug';
export type ErrorLogCategory =
  | 'api'
  | 'payment'
  | 'sync'
  | 'marketplace'
  | 'ai'
  | 'system'
  | 'wms'
  | 'seo'
  | 'auth'
  | 'inventory'
  | 'shipping'
  | 'holoo';

export type ErrorLogItem = {
  id: string;
  level: ErrorLogLevel;
  category: ErrorLogCategory;
  source: string;
  message: string;
  stack?: string;
  statusCode?: number;
  route?: string;
  method?: string;
  requestId?: string | null;
  sessionId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  userId?: string | null;
  fingerprint?: string;
  metadata?: unknown;
  rawPayload?: unknown;
  resolvedAt?: string | null;
  resolvedNote?: string;
  createdAt: string;
  updatedAt: string;
  occurrenceCount?: number;
  openCount?: number;
  lastSeenAt?: string;
};

export type ErrorLogsResponse = {
  data: ErrorLogItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: {
    total: number;
    open: number;
    resolved: number;
    error: number;
    warning: number;
    info: number;
    success: number;
    debug: number;
  };
  daily?: Array<{ date: string; total: number; error: number }>;
  topSources?: Array<{ source: string; count: number; open: number; error: number }>;
  topFingerprints?: Array<{
    fingerprint: string;
    count: number;
    open: number;
    source: string;
    message: string;
    lastSeenAt: string;
  }>;
  categories?: Array<{ category: ErrorLogCategory | string; count: number }>;
  grouped?: boolean;
};

export type PaletteColorKey = 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error';
