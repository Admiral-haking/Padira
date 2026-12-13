import { AlertTriangle, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { AuditLogsResponse, PaletteColorKey } from '../audit-logs-types';
import {
  numberFormatter,
  actionMeta,
  entityLabel,
  formatDate,
  roleLabels,
} from '../audit-logs-helpers';

const statColorClasses: Record<PaletteColorKey, string> = {
  primary: 'border-primary/20 bg-primary/[0.04] text-primary',
  secondary: 'border-secondary/30 bg-secondary/20 text-secondary-foreground',
  info: 'border-sky-600/20 bg-sky-600/5 text-sky-700',
  success: 'border-success/30 bg-success/10 text-success',
  warning: 'border-warning/30 bg-warning/20 text-warning-foreground',
  error: 'border-destructive/20 bg-destructive/5 text-destructive',
};

const statIconClasses: Record<PaletteColorKey, string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary text-secondary-foreground',
  info: 'bg-sky-600/10 text-sky-700',
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/30 text-warning-foreground',
  error: 'bg-destructive/10 text-destructive',
};

export function StatCard({
  title,
  value,
  colorKey,
  icon,
}: {
  title: string;
  value: number;
  colorKey: PaletteColorKey;
  icon: ReactNode;
}) {
  return (
    <Card className={`gap-3 p-4 shadow-none ${statColorClasses[colorKey]}`}>
      <div className="flex items-center gap-3">
        <div
          className={`grid size-10 shrink-0 place-items-center rounded-lg ${statIconClasses[colorKey]}`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="text-xl font-black tabular-nums">{numberFormatter.format(value)}</p>
        </div>
      </div>
    </Card>
  );
}

export function TopActors({ actors }: { actors: AuditLogsResponse['topActors'] }) {
  return (
    <Card className="shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">فعال‌ترین کاربران (۷ روز اخیر)</CardTitle>
      </CardHeader>
      <CardContent>
      {actors.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          فعالیتی ثبت نشده است.
        </p>
      ) : (
        <div className="space-y-3">
          {actors.map((a) => (
            <div key={a.id ?? a.phone ?? a.name} className="flex items-center gap-2">
              <UserRound aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{a.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {[a.phone, ...(a.roles ?? []).map((role) => roleLabels[role] ?? role)]
                    .filter(Boolean)
                    .join(' · ') || 'بدون اطلاعات کاربر'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {a.highRisk ? (
                  <Badge variant="outline" className="border-warning/40 bg-warning/20 text-warning-foreground">
                    {numberFormatter.format(a.highRisk)}
                  </Badge>
                ) : null}
                <Badge variant="secondary">{numberFormatter.format(a.count)} اقدام</Badge>
              </div>
            </div>
          ))}
        </div>
      )}
      </CardContent>
    </Card>
  );
}

export function DailyActivity({ days }: { days: AuditLogsResponse['daily'] }) {
  const max = Math.max(1, ...days.map((day) => day.total));

  return (
    <Card className="shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">فعالیت ۷ روز اخیر</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex min-h-24 items-end gap-2">
          {days.map((day) => {
            const date = new Date(`${day.date}T00:00:00`);
            const label = Number.isNaN(date.getTime())
              ? day.date
              : new Intl.DateTimeFormat('fa-IR', { weekday: 'short' }).format(date);
            const description = `${label}: ${numberFormatter.format(day.total)} اقدام`;

            return (
              <div
                key={day.date}
                role="img"
                aria-label={description}
                title={description}
                className="flex min-w-0 flex-1 flex-col items-center gap-2"
              >
                <div className="flex h-16 w-full max-w-9 items-end overflow-hidden rounded-md bg-muted">
                  <div
                    className={`w-full ${day.total > 0 ? 'bg-primary' : 'bg-border'}`}
                    style={{ height: `${Math.max(8, (day.total / max) * 64)}px` }}
                  />
                </div>
                <span className="truncate text-xs text-muted-foreground">{label}</span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export function AlertsPanel({ alerts }: { alerts: AuditLogsResponse['alerts'] }) {
  return (
    <Card className="shadow-none">
      <CardHeader className="flex flex-row items-center gap-2 pb-3">
        <AlertTriangle aria-hidden="true" className="size-4 text-warning-foreground" />
        <CardTitle className="text-base">هشدارهای اخیر</CardTitle>
      </CardHeader>
      <CardContent>
      {alerts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          مورد مشکوکی ثبت نشده است.
        </p>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div key={alert.id} className="space-y-1 border-b pb-3 last:border-0 last:pb-0">
              <p className="truncate text-sm font-semibold">
                {alert.summary || `${actionMeta[alert.action].label} ${entityLabel(alert.entity)}`}
              </p>
              <p className="text-xs text-muted-foreground">
                {alert.actorName || 'نامشخص'} · {formatDate(alert.createdAt)}
              </p>
            </div>
          ))}
        </div>
      )}
      </CardContent>
    </Card>
  );
}
