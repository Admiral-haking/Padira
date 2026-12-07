'use client';

import {
  ErrorOutlineRounded,
  SearchRounded,
  TaskAltRounded,
  WarningAmberRounded,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Chip,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import type { EnvHealthSummary, EnvVariableSummary } from '@/hooks/admin/site-settings/hooks';
import EnvironmentCardSection from './environment-card-section';

interface EnvironmentVariablesCardProps {
  envSummary: EnvVariableSummary[];
  envHealth?: EnvHealthSummary | null;
}

export default function EnvironmentVariablesCard({
  envSummary,
  envHealth,
}: EnvironmentVariablesCardProps) {
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLocaleLowerCase('fa-IR');
  const filteredSummary = useMemo(
    () =>
      normalizedQuery
        ? envSummary.filter((item) =>
            [item.key, item.label, item.description, item.group]
              .filter(Boolean)
              .join(' ')
              .toLocaleLowerCase('fa-IR')
              .includes(normalizedQuery),
          )
        : envSummary,
    [envSummary, normalizedQuery],
  );
  if (!envSummary.length) {
    return null;
  }
  const grouped = filteredSummary.reduce<Record<string, EnvVariableSummary[]>>((acc, item) => {
    const category = item.category ?? 'core';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(item);
    return acc;
  }, {});

  const categoryOrder = [
    'core',
    'database',
    'auth',
    'payments',
    'marketplaces',
    'notifications',
    'ai',
    'voice',
    'network',
    'operations',
  ];
  const orderedEntries = Object.entries(grouped).sort(
    ([a], [b]) =>
      (categoryOrder.indexOf(a) === -1 ? 99 : categoryOrder.indexOf(a)) -
      (categoryOrder.indexOf(b) === -1 ? 99 : categoryOrder.indexOf(b)),
  );
  const requiredIssues = envSummary.filter((item) => item.status === 'error').length;
  const warnings = envSummary.filter((item) => item.status === 'warning').length;
  const configured = filteredSummary.filter((item) => item.present && item.status === 'ok').length;
  const criticalItems = filteredSummary.filter((item) => item.status === 'error').slice(0, 6);
  const score =
    envHealth?.score ??
    Math.max(0, Math.round((configured / Math.max(filteredSummary.length, 1)) * 100));

  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 2, md: 3 }, bgcolor: 'rgba(var(--mui-palette-primary-lightChannel) / 0.04)' }}
    >
      <Stack spacing={1.5} mb={2}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={1}>
          <Box>
            <Typography variant="h6" fontWeight={600}>
              وضعیت متغیرهای محیطی و امنیت
            </Typography>
            <Typography variant="body2" color="text.secondary">
              این صفحه رجیستری کامل و وضعیت متغیرهای محیطی را بر اساس بخش‌های مستقل نشان می‌دهد.
              مقدارهای حساس فقط به‌صورت جایگزینی امن در secret store سرور ویرایش می‌شوند؛ مقدار فعلی
              هرگز نمایش داده نمی‌شود و تغییر آن پس از restart سرویس اعمال می‌شود.
            </Typography>
          </Box>
          <Stack sx={{ minWidth: { md: 220 } }} spacing={0.5}>
            <Typography variant="caption" color="text.secondary">
              امتیاز سلامت تنظیمات: {score.toLocaleString('fa-IR')}٪
            </Typography>
            <LinearProgress
              variant="determinate"
              value={score}
              sx={{
                height: 9,
                borderRadius: 99,
                bgcolor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.13)',
              }}
            />
          </Stack>
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <Chip icon={<TaskAltRounded />} color="success" label={`${configured} مورد سالم`} />
          <Chip icon={<WarningAmberRounded />} color="warning" label={`${warnings} هشدار`} />
          <Chip
            icon={<ErrorOutlineRounded />}
            color="error"
            label={`${requiredIssues} خطای ضروری`}
          />
          {envHealth?.missingRequired ? (
            <Chip
              color="error"
              variant="outlined"
              label={`${envHealth.missingRequired} متغیر ضروری خالی`}
            />
          ) : null}
        </Stack>
        {envHealth?.groupIssues?.map((issue) => (
          <Alert key={issue.group} severity={issue.status}>
            {issue.message}
          </Alert>
        ))}
        {criticalItems.length ? (
          <Alert severity="error">
            موارد فوری: {criticalItems.map((item) => item.label).join('، ')}
          </Alert>
        ) : null}
        <TextField
          size="small"
          fullWidth
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="جست‌وجو در کلیدها، سرویس‌ها و توضیحات..."
          inputProps={{ 'aria-label': 'جست‌وجو در متغیرهای محیطی' }}
          InputProps={{
            startAdornment: (
              <SearchRounded fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
            ),
          }}
        />
        <Typography variant="caption" color="text.secondary">
          نمایش {filteredSummary.length.toLocaleString('fa-IR')} مورد از{' '}
          {envSummary.length.toLocaleString('fa-IR')} مورد
        </Typography>
      </Stack>

      <Grid container spacing={2}>
        {orderedEntries.map(([category, items]) => (
          <Grid key={category} size={{ xs: 12, md: 6 }}>
            <EnvironmentCardSection category={category} items={items} />
          </Grid>
        ))}
      </Grid>
    </Paper>
  );
}
