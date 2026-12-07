export type AuditAction = 'create' | 'update' | 'delete' | 'login' | 'logout' | 'publish' | 'other';
export type AuditSeverity = 'low' | 'medium' | 'high' | 'critical';

export type AuditChange = { field: string; before?: unknown; after?: unknown };

export type AuditLogItem = {
  id: string;
  action: AuditAction;
  entity: string;
  entityId?: string | null;
  entityLabel?: string;
  summary?: string;
  actorId?: string | null;
  actorName?: string;
  actorPhone?: string;
  actorRoles?: string[];
  changes?: AuditChange[];
  route?: string;
  method?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  sessionId?: string;
  metadata?: Record<string, unknown>;
  rawPayload?: unknown;
  severity: AuditSeverity;
  suspicious: boolean;
  createdAt: string;
};

export type AuditLogsResponse = {
  data: AuditLogItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  stats: {
    total: number;
    create: number;
    update: number;
    delete: number;
    login?: number;
    logout?: number;
    publish?: number;
    other?: number;
    high?: number;
    suspicious: number;
    critical: number;
  };
  topActors: Array<{
    id: string | null;
    name: string;
    phone?: string | null;
    roles?: string[];
    count: number;
    highRisk?: number;
  }>;
  daily: Array<{ date: string; total: number }>;
  alerts: Array<{
    id: string;
    action: AuditAction;
    entity: string;
    entityLabel?: string;
    summary?: string;
    actorName?: string;
    createdAt: string;
  }>;
  entities?: Array<{ entity: string; count: number; suspicious: number }>;
  topRoutes?: Array<{ route: string; count: number }>;
};

export type PaletteColorKey = 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error';
