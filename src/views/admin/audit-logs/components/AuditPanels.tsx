import { Box, Chip, Paper, Stack, Tooltip, Typography } from '@mui/material';
import { PersonRounded, WarningRounded } from '@mui/icons-material';
import type { ReactNode } from 'react';

import type { AuditLogsResponse, PaletteColorKey } from '../audit-logs-types';
import {
  numberFormatter,
  colorVar,
  colorAlpha,
  actionMeta,
  entityLabel,
  formatDate,
  roleLabels,
} from '../audit-logs-helpers';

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
    <Paper
      elevation={0}
      sx={{
        p: 2,
        borderRadius: 1,
        border: '1px solid',
        borderColor: colorAlpha(colorKey, 0.22),
        bgcolor: colorAlpha(colorKey, 0.08),
      }}
    >
      <Stack direction="row" spacing={1.25} alignItems="center">
        <Box
          sx={{
            width: 42,
            height: 42,
            display: 'grid',
            placeItems: 'center',
            borderRadius: 1,
            color: colorVar(colorKey),
            bgcolor: colorAlpha(colorKey, 0.14),
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">
            {title}
          </Typography>
          <Typography variant="h6" fontWeight={900}>
            {numberFormatter.format(value)}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}

export function TopActors({ actors }: { actors: AuditLogsResponse['topActors'] }) {
  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 1, border: 1, borderColor: 'divider' }}>
      <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
        فعال‌ترین کاربران (۷ روز اخیر)
      </Typography>
      {actors.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          فعالیتی ثبت نشده است.
        </Typography>
      ) : (
        <Stack spacing={1}>
          {actors.map((a) => (
            <Stack key={a.id ?? a.phone ?? a.name} direction="row" alignItems="center" gap={1}>
              <PersonRounded fontSize="small" color="action" />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" fontWeight={800} noWrap>
                  {a.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {[a.phone, ...(a.roles ?? []).map((role) => roleLabels[role] ?? role)]
                    .filter(Boolean)
                    .join(' · ') || 'بدون اطلاعات کاربر'}
                </Typography>
              </Box>
              <Stack direction="row" gap={0.5}>
                {a.highRisk ? (
                  <Chip size="small" color="warning" label={numberFormatter.format(a.highRisk)} />
                ) : null}
                <Chip size="small" label={`${numberFormatter.format(a.count)} اقدام`} />
              </Stack>
            </Stack>
          ))}
        </Stack>
      )}
    </Paper>
  );
}

export function DailyActivity({ days }: { days: AuditLogsResponse['daily'] }) {
  const max = Math.max(1, ...days.map((day) => day.total));

  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 1, border: 1, borderColor: 'divider' }}>
      <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
        فعالیت ۷ روز اخیر
      </Typography>
      <Stack direction="row" gap={1} alignItems="end" sx={{ minHeight: 96 }}>
        {days.map((day) => {
          const date = new Date(`${day.date}T00:00:00`);
          const label = Number.isNaN(date.getTime())
            ? day.date
            : new Intl.DateTimeFormat('fa-IR', { weekday: 'short' }).format(date);

          return (
            <Tooltip key={day.date} title={`${label}: ${numberFormatter.format(day.total)} اقدام`}>
              <Stack alignItems="center" gap={0.75} sx={{ flex: 1, minWidth: 0 }}>
                <Box
                  sx={{
                    width: '100%',
                    maxWidth: 34,
                    height: 64,
                    display: 'flex',
                    alignItems: 'end',
                    borderRadius: 1.5,
                    bgcolor: 'action.hover',
                    overflow: 'hidden',
                  }}
                >
                  <Box
                    sx={{
                      width: '100%',
                      height: `${Math.max(8, (day.total / max) * 64)}px`,
                      bgcolor: day.total > 0 ? 'primary.main' : 'divider',
                    }}
                  />
                </Box>
                <Typography variant="caption" color="text.secondary" noWrap>
                  {label}
                </Typography>
              </Stack>
            </Tooltip>
          );
        })}
      </Stack>
    </Paper>
  );
}

export function AlertsPanel({ alerts }: { alerts: AuditLogsResponse['alerts'] }) {
  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 1, border: 1, borderColor: 'divider' }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
        <WarningRounded color="warning" />
        <Typography variant="subtitle2" fontWeight={800}>
          هشدارهای اخیر
        </Typography>
      </Stack>
      {alerts.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          مورد مشکوکی ثبت نشده است.
        </Typography>
      ) : (
        <Stack spacing={1}>
          {alerts.map((alert) => (
            <Box key={alert.id} sx={{ borderBottom: 1, borderColor: 'divider', pb: 1 }}>
              <Typography variant="body2" fontWeight={700} noWrap>
                {alert.summary || `${actionMeta[alert.action].label} ${entityLabel(alert.entity)}`}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {alert.actorName || 'نامشخص'} · {formatDate(alert.createdAt)}
              </Typography>
            </Box>
          ))}
        </Stack>
      )}
    </Paper>
  );
}
