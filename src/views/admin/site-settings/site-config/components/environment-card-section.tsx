'use client';

import {
  AutoAwesomeRounded,
  BuildRounded,
  CreditScoreRounded,
  HubRounded,
  LockRounded,
  NetworkCheckRounded,
  PublicRounded,
  ReceiptRounded,
  StorageRounded,
} from '@mui/icons-material';
import { Alert, Chip, Divider, Paper, Stack, Typography } from '@mui/material';
import type { EnvVariableSummary } from '@/hooks/admin/site-settings/hooks';

export type EnvironmentCategoryMeta = {
  label: string;
  icon: React.ElementType;
  tone: 'primary' | 'secondary' | 'success' | 'warning' | 'info';
};

export const ENV_CATEGORY_META: Record<string, EnvironmentCategoryMeta> = {
  core: { label: 'پیکربندی عمومی', icon: PublicRounded, tone: 'primary' },
  database: { label: 'دیتابیس', icon: StorageRounded, tone: 'secondary' },
  auth: { label: 'احراز هویت', icon: LockRounded, tone: 'warning' },
  payments: { label: 'پرداخت', icon: CreditScoreRounded, tone: 'success' },
  marketplaces: { label: 'مارکت‌پلیس‌ها', icon: HubRounded, tone: 'info' },
  notifications: { label: 'پیامک و اعلان', icon: ReceiptRounded, tone: 'info' },
  ai: { label: 'هوش مصنوعی', icon: AutoAwesomeRounded, tone: 'secondary' },
  voice: { label: 'تماس و مرکز تلفن', icon: ReceiptRounded, tone: 'secondary' },
  network: { label: 'شبکه و پروکسی', icon: NetworkCheckRounded, tone: 'secondary' },
  operations: { label: 'عملیات و استقرار', icon: BuildRounded, tone: 'warning' },
};

interface EnvironmentCardSectionProps {
  category: string;
  items: EnvVariableSummary[];
}

export default function EnvironmentCardSection({ category, items }: EnvironmentCardSectionProps) {
  const meta = ENV_CATEGORY_META[category] ?? ENV_CATEGORY_META.core;
  const Icon = meta.icon;

  return (
    <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
      <Stack direction="row" spacing={1} alignItems="center" mb={1.5}>
        <Icon color={meta.tone} fontSize="small" />
        <Typography variant="subtitle1" fontWeight={600}>
          {meta.label}
        </Typography>
      </Stack>
      <Stack spacing={1.25}>
        {items.map((env) => {
          const status = env.status ?? (env.present ? 'ok' : 'error');
          const statusColor =
            status === 'error' ? 'error' : status === 'warning' ? 'warning' : 'success';
          return (
            <Stack
              key={env.key}
              spacing={0.75}
              sx={{ borderLeft: 3, borderColor: `${statusColor}.light`, pl: 1.5 }}
            >
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body1" fontWeight={600}>
                  {env.label}
                </Typography>
                <Chip
                  size="small"
                  color={statusColor}
                  label={
                    status === 'error' ? 'نیاز به اصلاح' : status === 'warning' ? 'هشدار' : 'سالم'
                  }
                />
                {env.optional ? <Chip size="small" variant="outlined" label="اختیاری" /> : null}
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {env.description}
              </Typography>
              {env.issues?.length ? (
                <Alert severity={status === 'error' ? 'error' : 'warning'} sx={{ py: 0.25 }}>
                  {env.issues.join(' ')}
                </Alert>
              ) : null}
              {env.example ? (
                <Typography variant="caption" color="text.secondary">
                  مثال: {env.example}
                </Typography>
              ) : null}
              {env.aliases?.length ? (
                <Typography variant="caption" color="text.secondary" sx={{ direction: 'ltr' }}>
                  aliases: {env.aliases.join(', ')}
                </Typography>
              ) : null}
              {env.sourceKey && env.sourceKey !== env.key ? (
                <Typography variant="caption" color="warning.main" sx={{ direction: 'ltr' }}>
                  active source: {env.sourceKey}
                </Typography>
              ) : null}
              {env.callbackUrl ? (
                <Typography
                  variant="caption"
                  color="primary"
                  sx={{ direction: 'ltr', wordBreak: 'break-all' }}
                >
                  callback: {env.callbackUrl}
                </Typography>
              ) : null}
              {env.secret ? (
                <Typography variant="caption" sx={{ direction: 'ltr' }}>
                  {env.maskedValue ?? '***'}
                </Typography>
              ) : env.value ? (
                <Typography variant="caption" sx={{ direction: 'ltr' }}>
                  {env.value}
                </Typography>
              ) : null}
              <Typography variant="caption" color="text.secondary">
                {env.secret || env.editPolicy === 'secret-store'
                  ? 'نحوهٔ تنظیم: فقط secret store سرور'
                  : 'نحوهٔ تنظیم: ENV سرور؛ اعمال پس از راه‌اندازی مجدد'}
              </Typography>
            </Stack>
          );
        })}
      </Stack>
      <Divider sx={{ mt: 1.5 }} />
    </Paper>
  );
}
