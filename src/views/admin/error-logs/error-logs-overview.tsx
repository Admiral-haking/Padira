import {
  BugReportRounded,
  CheckCircleRounded,
  ErrorRounded,
  ReportProblemRounded,
} from '@mui/icons-material';
import { Box, Button, Chip, Grid, Paper, Stack, Typography } from '@mui/material';

import { StatCard, WeeklyTrendChart } from './index';
import { numberFormatter, summarizeErrorMessage } from './error-logs-helpers';
import type { ErrorLogsResponse } from './error-logs-types';

type ErrorLogsOverviewProps = {
  data?: ErrorLogsResponse;
  onSourceSelect: (source: string) => void;
  onFingerprintSelect: (fingerprint: string) => void;
};

export function ErrorLogsOverview({
  data,
  onSourceSelect,
  onFingerprintSelect,
}: ErrorLogsOverviewProps) {
  return (
    <>
      <Grid container spacing={1.5}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="کل لاگ‌ها"
            value={data?.stats.total ?? 0}
            colorKey="info"
            icon={<BugReportRounded />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="باز"
            value={data?.stats.open ?? 0}
            colorKey="warning"
            icon={<ReportProblemRounded />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="خطا"
            value={data?.stats.error ?? 0}
            colorKey="error"
            icon={<ErrorRounded />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="حل‌شده"
            value={data?.stats.resolved ?? 0}
            colorKey="success"
            icon={<CheckCircleRounded />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="هشدار"
            value={data?.stats.warning ?? 0}
            colorKey="warning"
            icon={<ReportProblemRounded />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="اطلاع"
            value={data?.stats.info ?? 0}
            colorKey="info"
            icon={<BugReportRounded />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="موفق"
            value={data?.stats.success ?? 0}
            colorKey="success"
            icon={<CheckCircleRounded />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="تشخیصی"
            value={data?.stats.debug ?? 0}
            colorKey="secondary"
            icon={<BugReportRounded />}
          />
        </Grid>
      </Grid>

      <Grid container spacing={1.5}>
        <Grid size={{ xs: 12, lg: 6 }}>
          {data?.daily?.length ? <WeeklyTrendChart daily={data.daily} /> : null}
        </Grid>
        <Grid size={{ xs: 12, lg: 3 }}>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
            <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 1.5 }}>
              منبع‌های پرتکرار
            </Typography>
            <Stack spacing={1}>
              {(data?.topSources ?? []).slice(0, 6).map((item) => (
                <Button
                  key={item.source}
                  variant="text"
                  onClick={() => onSourceSelect(item.source)}
                  sx={{ justifyContent: 'space-between', px: 1, borderRadius: 2 }}
                >
                  <Typography variant="caption" dir="ltr" noWrap>
                    {item.source}
                  </Typography>
                  <Chip
                    size="small"
                    color={item.error > 0 ? 'error' : item.open > 0 ? 'warning' : 'default'}
                    label={numberFormatter.format(item.count)}
                  />
                </Button>
              ))}
              {!(data?.topSources ?? []).length ? (
                <Typography variant="body2" color="text.secondary">
                  داده‌ای در بازه فعلی نیست.
                </Typography>
              ) : null}
            </Stack>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, lg: 3 }}>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
            <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 1.5 }}>
              خطاهای تکرارشونده
            </Typography>
            <Stack spacing={1}>
              {(data?.topFingerprints ?? []).slice(0, 5).map((item) => (
                <Box
                  key={item.fingerprint}
                  onClick={() => onFingerprintSelect(item.fingerprint)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onFingerprintSelect(item.fingerprint);
                    }
                  }}
                  sx={{ borderBottom: 1, borderColor: 'divider', pb: 1, cursor: 'pointer' }}
                >
                  <Stack direction="row" gap={1} alignItems="center">
                    <Chip
                      size="small"
                      color="error"
                      label={`${numberFormatter.format(item.count)} کل`}
                    />
                    {item.open > 0 ? (
                      <Chip
                        size="small"
                        color="warning"
                        variant="outlined"
                        label={`${numberFormatter.format(item.open)} باز`}
                      />
                    ) : null}
                    <Typography variant="caption" dir="ltr" color="text.secondary" noWrap>
                      {item.source}
                    </Typography>
                  </Stack>
                  <Typography variant="body2" fontWeight={800} noWrap sx={{ mt: 0.5 }}>
                    {summarizeErrorMessage(item.message, 180)}
                  </Typography>
                </Box>
              ))}
              {!(data?.topFingerprints ?? []).length ? (
                <Typography variant="body2" color="text.secondary">
                  خطای تکراری ثبت نشده است.
                </Typography>
              ) : null}
            </Stack>
          </Paper>
        </Grid>
      </Grid>
    </>
  );
}
