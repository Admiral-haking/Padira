'use client';

import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  FormControlLabel,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import {
  Inventory2Rounded,
  MenuBookRounded,
  NotificationsActiveRounded,
  RefreshRounded,
  ReportProblemRounded,
  ShieldRounded,
} from '@mui/icons-material';
import Link from 'next/link';

import RiskCard from './components/RiskCard';
import RiskStatCard from './components/RiskStatCard';
import RiskTable from './components/RiskTable';
import type { useInventoryRiskController } from './index.inventory-risk-controller';

type Model = ReturnType<typeof useInventoryRiskController>;

export function renderInventoryRisk(model: Model) {
  const {
    data,
    error,
    isLoading,
    isValidating,
    mutate,
    rows,
    allRows,
    running,
    bulkPending,
    criticalOnly,
    setCriticalOnly,
    selectedIds,
    allSelected,
    toggleRow,
    toggleAll,
    runSweep,
    bulkNotify,
  } = model;

  const hasSelection = selectedIds.length > 0;

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
      <Stack spacing={2.5}>
        <Paper
          elevation={0}
          sx={{ p: { xs: 2, md: 3 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
        >
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between">
            <Box>
              <Typography variant="h4" fontWeight={950}>
                ریسک موجودی
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 760 }}>
                مواردی که ممکن است باعث فروش بیش از موجودی یا sync اشتباه شوند، بر اساس ledger سایت
                و رزروها اینجا جمع شده‌اند. برای معنی هر ستون، نشانگر را روی عنوان آن نگه دارید.
              </Typography>
              <Button
                component={Link}
                href="/admin/help/inventory"
                size="small"
                startIcon={<MenuBookRounded />}
                sx={{ mt: 0.75, px: 0 }}
              >
                راهنمای مفاهیم موجودی
              </Button>
            </Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems="flex-start">
              <Button
                variant="outlined"
                startIcon={<RefreshRounded />}
                disabled={isValidating || running}
                onClick={() => void mutate()}
              >
                به‌روزرسانی
              </Button>
              <Button
                variant="contained"
                color="error"
                startIcon={<ShieldRounded />}
                disabled={running}
                onClick={() => void runSweep()}
              >
                اجرای بررسی و هشدار
              </Button>
            </Stack>
          </Stack>
        </Paper>

        <Alert severity="info">
          بررسی خودکار ریسک فقط هشدار و تحلیل ثبت می‌کند و هرگز موجودی یا وضعیت فروش واریانت‌ها را
          تغییر نمی‌دهد. قفل خودکار و قفل دستی غیرفعال است و وضعیت ریسک هرگز فروش واریانت را قفل
          نمی‌کند.
        </Alert>

        {error ? (
          <Alert severity="error">
            {error instanceof Error ? error.message : 'دریافت ریسک موجودی ناموفق بود.'}
          </Alert>
        ) : null}
        {isLoading ? <LinearProgress /> : null}

        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <RiskStatCard
              label="کل موارد باز"
              value={data?.total ?? 0}
              color="info"
              icon={<Inventory2Rounded />}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <RiskStatCard
              label="بحرانی"
              value={data?.critical ?? 0}
              color="error"
              icon={<ReportProblemRounded />}
              hint="رزرو بیش از موجودی یا فرمول ناسازگار"
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <RiskStatCard
              label="هشدار"
              value={data?.warning ?? 0}
              color="warning"
              icon={<ReportProblemRounded />}
            />
          </Grid>
        </Grid>

        <Paper
          elevation={0}
          sx={{ p: { xs: 1.25, md: 1.75 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.25}
            alignItems={{ xs: 'stretch', md: 'center' }}
            justifyContent="space-between"
          >
            <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap">
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={criticalOnly}
                    onChange={(event) => setCriticalOnly(event.target.checked)}
                  />
                }
                label="فقط ریسک بحرانی"
              />
              <Chip
                size="small"
                variant="outlined"
                label={`نمایش ${rows.length} از ${allRows.length}`}
              />
              {hasSelection ? (
                <Chip
                  size="small"
                  color="primary"
                  label={`${selectedIds.length} ردیف انتخاب شده`}
                />
              ) : null}
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<NotificationsActiveRounded />}
                disabled={!hasSelection || bulkPending}
                onClick={() => void bulkNotify()}
              >
                ارسال گزارش به بله
              </Button>
            </Stack>
          </Stack>
        </Paper>

        <Box sx={{ display: { xs: 'none', md: 'block' } }}>
          <RiskTable
            rows={rows}
            selectedIds={selectedIds}
            allSelected={allSelected}
            onToggleRow={toggleRow}
            onToggleAll={toggleAll}
          />
        </Box>

        <Stack spacing={1.25} sx={{ display: { xs: 'flex', md: 'none' } }}>
          {rows.map((row) => (
            <RiskCard
              key={row.variantId}
              row={row}
              selected={selectedIds.includes(row.variantId)}
              onToggleSelect={toggleRow}
            />
          ))}
          {!rows.length ? <Alert severity="success">مورد ریسک باز پیدا نشد.</Alert> : null}
        </Stack>
      </Stack>
    </Container>
  );
}
