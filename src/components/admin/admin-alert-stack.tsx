'use client';

import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import InfoRoundedIcon from '@mui/icons-material/InfoRounded';
import PendingActionsRoundedIcon from '@mui/icons-material/PendingActionsRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  Alert,
  Badge,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import {
  dismissAlert,
  markAlertRead,
  markAllAlertsRead,
  useAdminAlerts,
} from './admin-alert-store';
import type { AdminAlertSeverity } from './admin-alerts';

const META: Record<
  AdminAlertSeverity,
  { color: 'error' | 'warning' | 'success' | 'info'; icon: typeof ErrorRoundedIcon; label: string }
> = {
  error: { color: 'error', icon: ErrorRoundedIcon, label: 'خطا' },
  warning: { color: 'warning', icon: WarningAmberRoundedIcon, label: 'هشدار' },
  pending: { color: 'warning', icon: PendingActionsRoundedIcon, label: 'در انتظار' },
  reconciliation: { color: 'warning', icon: PendingActionsRoundedIcon, label: 'بررسی مجدد' },
  success: { color: 'success', icon: TaskAltRoundedIcon, label: 'موفق' },
  info: { color: 'info', icon: InfoRoundedIcon, label: 'اطلاع' },
};

export default function AdminAlertStack() {
  const alerts = useAdminAlerts();
  const [historyOpen, setHistoryOpen] = useState(false);
  const visible = alerts.slice(-5).reverse();
  const unreadCount = useMemo(() => alerts.filter((alert) => !alert.read).length, [alerts]);
  return (
    <>
      <Box
        component="section"
        aria-label="اعلان‌های سیستم"
        aria-live="polite"
        sx={{
          position: 'fixed',
          top: 'max(16px, env(safe-area-inset-top))',
          insetInlineEnd: { xs: 12, sm: 20 },
          width: { xs: 'calc(100vw - 24px)', sm: 410 },
          zIndex: (theme) => theme.zIndex.snackbar + 20,
          pointerEvents: 'none',
        }}
      >
        <Stack spacing={1}>
          {visible.map((alert) => {
            const meta = META[alert.severity];
            const Icon = meta.icon;
            return (
              <Alert
                key={alert.id}
                role={alert.severity === 'error' ? 'alert' : 'status'}
                severity={meta.color}
                icon={<Icon fontSize="small" />}
                sx={{
                  pointerEvents: 'auto',
                  alignItems: 'flex-start',
                  borderRadius: 2,
                  boxShadow: '0 16px 40px rgba(15,23,42,.2)',
                  '& .MuiAlert-message': { minWidth: 0, width: '100%' },
                }}
                action={
                  <IconButton
                    aria-label="بستن اعلان"
                    size="small"
                    color="inherit"
                    onClick={() => dismissAlert(alert.id)}
                  >
                    <CloseRoundedIcon fontSize="small" />
                  </IconButton>
                }
              >
                <Stack gap={0.5} minWidth={0}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                    <Typography variant="subtitle2" fontWeight={900}>
                      {alert.title}
                    </Typography>
                    <Chip size="small" label={meta.label} color={meta.color} variant="outlined" />
                  </Stack>
                  <Typography variant="body2" sx={{ lineHeight: 1.8, overflowWrap: 'anywhere' }}>
                    {alert.message}
                  </Typography>
                  {alert.action ? (
                    <Button
                      size="small"
                      color="inherit"
                      onClick={() => markAlertRead(alert.id)}
                      sx={{ alignSelf: 'flex-start', fontWeight: 800 }}
                    >
                      {alert.action.label}
                    </Button>
                  ) : null}
                </Stack>
              </Alert>
            );
          })}
        </Stack>
      </Box>
      <Box
        sx={{
          position: 'fixed',
          insetInlineEnd: { xs: 12, sm: 20 },
          bottom: { xs: 72, md: 20 },
          zIndex: (theme) => theme.zIndex.snackbar + 21,
        }}
      >
        <Badge badgeContent={unreadCount} color="error">
          <Button
            variant="contained"
            size="small"
            onClick={() => setHistoryOpen(true)}
            aria-label="مرکز اعلان‌ها"
          >
            اعلان‌ها
          </Button>
        </Badge>
      </Box>
      <Drawer
        anchor="right"
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 430 }, p: 2 } }}
      >
        <Stack gap={1.5}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6" fontWeight={900}>
              مرکز اعلان‌ها
            </Typography>
            <IconButton onClick={() => setHistoryOpen(false)} aria-label="بستن مرکز اعلان‌ها">
              <CloseRoundedIcon />
            </IconButton>
          </Stack>
          <Stack direction="row" gap={1}>
            <Button size="small" onClick={markAllAlertsRead}>
              خوانده شد
            </Button>
            <Button
              size="small"
              onClick={() =>
                alerts
                  .filter((alert) => !alert.persistent)
                  .forEach((alert) => dismissAlert(alert.id))
              }
            >
              پاک‌کردن اطلاع‌ها
            </Button>
          </Stack>
          <Divider />
          {alerts.length === 0 ? (
            <Typography color="text.secondary">اعلانی وجود ندارد.</Typography>
          ) : (
            alerts
              .slice()
              .reverse()
              .map((alert) => {
                const meta = META[alert.severity];
                return (
                  <Alert
                    key={alert.id}
                    severity={meta.color}
                    onClick={() => markAlertRead(alert.id)}
                    sx={{ cursor: 'pointer' }}
                  >
                    <Typography fontWeight={800}>{alert.title}</Typography>
                    <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                      {alert.message}
                    </Typography>
                    {alert.jobId ? (
                      <Typography variant="caption">Job: {alert.jobId}</Typography>
                    ) : null}
                  </Alert>
                );
              })
          )}
        </Stack>
      </Drawer>
    </>
  );
}
