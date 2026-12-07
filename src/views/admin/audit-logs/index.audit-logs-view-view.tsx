'use client';
import {
  Box,
  Button,
  Chip,
  Container,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  AddCircleRounded,
  DeleteRounded,
  DownloadRounded,
  EditRounded,
  HistoryRounded,
  VisibilityRounded,
  WarningRounded,
} from '@mui/icons-material';
import { useEffect, useMemo, useState } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import type { AuditAction, AuditLogItem, AuditSeverity } from './audit-logs-types';
import {
  actionMeta,
  severityMeta,
  dateRangeOptions,
  entityLabel,
  entityLabels,
  fetcher,
  formatDate,
  formatRelativeDate,
  humanFieldLabel,
  metaString,
  roleLabels,
  resolveDateRange,
} from './audit-logs-helpers';
import DetailDialog from './components/DetailDialog';
import { StatCard, TopActors, DailyActivity, AlertsPanel } from './components/AuditPanels';

import type { useAuditLogsViewController } from './index.audit-logs-view-controller';

type Model = ReturnType<typeof useAuditLogsViewController>;

export function renderAuditLogsView(model: Model) {
  const {
    page,
    setPage,
    q,
    setQ,
    debouncedQ,
    setDebouncedQ,
    action,
    setAction,
    entity,
    setEntity,
    severity,
    setSeverity,
    dateRange,
    setDateRange,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    actorPhone,
    setActorPhone,
    actorRole,
    setActorRole,
    ip,
    setIp,
    requestId,
    setRequestId,
    routeFilter,
    setRouteFilter,
    method,
    setMethod,
    suspiciousOnly,
    setSuspiciousOnly,
    selected,
    setSelected,
    url,
    data,
    error,
    isLoading,
    stats,
    exportUrl,
    resetFilters,
    shareFilters,
    liveTail,
    setLiveTail,
    savedPresets,
    saveCurrentPreset,
    loadPreset,
    deletePreset,
  } = model;
  const entityOptions = new Map<string, string>(Object.entries(entityLabels));
  (data?.entities ?? []).forEach((item) => {
    if (item.entity) entityOptions.set(item.entity, entityLabel(item.entity));
  });

  return (
    <Container
      maxWidth="xl"
      dir="rtl"
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        const isTyping =
          target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
        if (event.key === '/' && !isTyping) {
          event.preventDefault();
          event.currentTarget
            .querySelector<HTMLInputElement>('input[aria-label="جست‌وجوی فعالیت‌ها"]')
            ?.focus();
        }
        if (event.key === 'Escape' && document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
      }}
      sx={{
        py: 3,
        color: 'text.primary',
        '& .MuiTypography-root': { color: 'text.primary' },
        '& .MuiTypography-colorTextSecondary': { color: 'text.secondary' },
        '& .MuiTableCell-root': { color: 'text.primary', fontWeight: 650 },
        '& .MuiInputBase-root, & .MuiInputLabel-root': { color: 'text.primary' },
        '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(20, 28, 45, 0.32)' },
      }}
    >
      <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 2 }}>
        <HistoryRounded color="primary" />
        <Typography variant="h5" fontWeight={900}>
          گزارش فعالیت کاربران
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Button href={exportUrl} variant="outlined" startIcon={<DownloadRounded />}>
          خروجی CSV
        </Button>
        <Button
          href={exportUrl.replace('export=csv', 'export=json')}
          variant="outlined"
          startIcon={<DownloadRounded />}
        >
          خروجی JSON
        </Button>
        <Button
          href={exportUrl.replace('export=csv', 'export=text')}
          variant="outlined"
          startIcon={<DownloadRounded />}
        >
          خروجی متن
        </Button>
        <Button variant="outlined" onClick={shareFilters}>
          اشتراک فیلترها
        </Button>
        <Button variant="outlined" onClick={saveCurrentPreset}>
          ذخیرهٔ فیلتر
        </Button>
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>فیلترهای ذخیره‌شده</InputLabel>
          <Select
            label="فیلترهای ذخیره‌شده"
            value=""
            onChange={(event) => {
              const preset = savedPresets.find((item) => item.name === event.target.value);
              if (preset) loadPreset(preset.query);
            }}
          >
            {savedPresets.map((preset) => (
              <MenuItem key={preset.name} value={preset.name}>
                <Stack direction="row" justifyContent="space-between" width="100%">
                  <span>{preset.name}</span>
                  <Button
                    size="small"
                    onClick={(event) => {
                      event.stopPropagation();
                      deletePreset(preset.name);
                    }}
                  >
                    حذف
                  </Button>
                </Stack>
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Typography variant="body2" fontWeight={800}>
            نمای زنده
          </Typography>
          <Switch
            checked={liveTail}
            onChange={(event) => setLiveTail(event.target.checked)}
            inputProps={{ 'aria-label': 'به‌روزرسانی زندهٔ فعالیت کاربران' }}
          />
        </Stack>
        <Button variant="text" onClick={resetFilters}>
          پاک‌کردن فیلترها
        </Button>
      </Stack>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            title="کل فعالیت‌ها"
            value={stats.total}
            colorKey="primary"
            icon={<HistoryRounded />}
          />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            title="افزودن"
            value={stats.create}
            colorKey="success"
            icon={<AddCircleRounded />}
          />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="ویرایش" value={stats.update} colorKey="info" icon={<EditRounded />} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="حذف" value={stats.delete} colorKey="error" icon={<DeleteRounded />} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            title="هشدارها"
            value={stats.suspicious}
            colorKey="warning"
            icon={<WarningRounded />}
          />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            title="اهمیت بالا"
            value={stats.high ?? 0}
            colorKey="warning"
            icon={<WarningRounded />}
          />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            title="بحرانی"
            value={stats.critical}
            colorKey="error"
            icon={<WarningRounded />}
          />
        </Grid>
      </Grid>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              borderRadius: 1,
              border: 1,
              borderColor: 'divider',
              position: 'sticky',
              top: 8,
              zIndex: 5,
              bgcolor: 'background.paper',
            }}
          >
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="جست‌وجو (کاربر، خلاصه، مورد)"
                  inputProps={{ 'aria-label': 'جست‌وجوی فعالیت‌ها' }}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>نوع اقدام</InputLabel>
                  <Select
                    label="نوع اقدام"
                    value={action}
                    onChange={(e) => setAction(e.target.value)}
                  >
                    <MenuItem value="">همه</MenuItem>
                    {(Object.keys(actionMeta) as AuditAction[]).map((a) => (
                      <MenuItem key={a} value={a}>
                        {actionMeta[a].label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>نوع مورد</InputLabel>
                  <Select
                    label="نوع مورد"
                    value={entity}
                    onChange={(e) => setEntity(e.target.value)}
                  >
                    <MenuItem value="">همه</MenuItem>
                    {Array.from(entityOptions.entries()).map(([key, label]) => (
                      <MenuItem key={key} value={key}>
                        {label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>اهمیت</InputLabel>
                  <Select
                    label="اهمیت"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                  >
                    <MenuItem value="">همه</MenuItem>
                    {(Object.keys(severityMeta) as AuditSeverity[]).map((key) => (
                      <MenuItem key={key} value={key}>
                        {severityMeta[key].label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>زمان</InputLabel>
                  <Select
                    label="زمان"
                    value={dateRange}
                    onChange={(e) => setDateRange(e.target.value)}
                  >
                    {dateRangeOptions.map((option) => (
                      <MenuItem key={option.value} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              {dateRange === 'custom' ? (
                <>
                  <Grid size={{ xs: 6, sm: 2 }}>
                    <TextField
                      fullWidth
                      size="small"
                      type="date"
                      label="از"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 2 }}>
                    <TextField
                      fullWidth
                      size="small"
                      type="date"
                      label="تا"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                </>
              ) : null}
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="موبایل"
                  value={actorPhone}
                  onChange={(e) => setActorPhone(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>نقش کاربر</InputLabel>
                  <Select
                    label="نقش کاربر"
                    value={actorRole}
                    onChange={(e) => setActorRole(e.target.value)}
                  >
                    <MenuItem value="">همه</MenuItem>
                    {Object.entries(roleLabels).map(([key, label]) => (
                      <MenuItem key={key} value={key}>
                        {label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="IP"
                  value={ip}
                  onChange={(e) => setIp(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="شناسهٔ درخواست"
                  value={requestId}
                  onChange={(e) => setRequestId(e.target.value)}
                  inputProps={{ dir: 'ltr' }}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Route"
                  value={routeFilter}
                  onChange={(e) => setRouteFilter(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Method</InputLabel>
                  <Select label="Method" value={method} onChange={(e) => setMethod(e.target.value)}>
                    <MenuItem value="">همه</MenuItem>
                    {['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].map((item) => (
                      <MenuItem key={item} value={item}>
                        {item}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>مشکوک</InputLabel>
                  <Select
                    label="مشکوک"
                    value={suspiciousOnly}
                    onChange={(e) => setSuspiciousOnly(e.target.value)}
                  >
                    <MenuItem value="">همه</MenuItem>
                    <MenuItem value="1">فقط هشدارها</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <TopActors actors={data?.topActors ?? []} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <AlertsPanel alerts={data?.alerts ?? []} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper elevation={0} sx={{ p: 2, borderRadius: 1, border: 1, borderColor: 'divider' }}>
            <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.5 }}>
              مسیرهای پرتکرار (۷ روز اخیر)
            </Typography>
            <Stack spacing={1}>
              {(data?.topRoutes ?? []).map((item) => (
                <Button
                  key={item.route}
                  variant="text"
                  onClick={() => setRouteFilter(item.route)}
                  sx={{ justifyContent: 'space-between', px: 1, borderRadius: 2 }}
                >
                  <Typography variant="caption" dir="ltr" noWrap>
                    {item.route}
                  </Typography>
                  <Chip size="small" label={item.count} />
                </Button>
              ))}
              {!(data?.topRoutes ?? []).length ? (
                <Typography variant="body2" color="text.secondary">
                  مسیری ثبت نشده است.
                </Typography>
              ) : null}
            </Stack>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12 }}>
          <DailyActivity days={data?.daily ?? []} />
        </Grid>
      </Grid>

      <Paper
        elevation={0}
        sx={{ borderRadius: 1, border: 1, borderColor: 'divider', overflow: 'hidden' }}
      >
        {isLoading ? <LinearProgress /> : null}
        {error ? (
          <Box sx={{ p: 3 }}>
            <Typography color="error">{(error as Error).message}</Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead
                sx={{ position: 'sticky', top: 0, zIndex: 2, bgcolor: 'background.paper' }}
              >
                <TableRow>
                  <TableCell>زمان</TableCell>
                  <TableCell>کاربر</TableCell>
                  <TableCell>اقدام</TableCell>
                  <TableCell>اهمیت</TableCell>
                  <TableCell>مورد</TableCell>
                  <TableCell>خلاصه</TableCell>
                  <TableCell align="center">جزئیات</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.data ?? []).map((item, rowIndex) => (
                  <TableRow
                    key={item.id}
                    hover
                    tabIndex={0}
                    aria-label={`فعالیت ${actionMeta[item.action].label}: ${item.summary || item.entityLabel || item.entity}`}
                    sx={{
                      contentVisibility: 'auto',
                      containIntrinsicSize: '0 72px',
                      bgcolor: item.suspicious
                        ? 'rgba(var(--mui-palette-warning-mainChannel) / 0.08)'
                        : item.severity === 'critical'
                          ? 'rgba(var(--mui-palette-error-mainChannel) / 0.06)'
                          : undefined,
                      borderInlineStart: '3px solid',
                      borderInlineStartColor:
                        item.suspicious || item.severity === 'critical'
                          ? 'warning.main'
                          : 'transparent',
                    }}
                  >
                    <TableCell sx={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                      {rowIndex === 0 ||
                      item.createdAt.slice(0, 10) !==
                        data?.data[rowIndex - 1]?.createdAt.slice(0, 10) ? (
                        <Typography
                          component="div"
                          variant="caption"
                          fontWeight={950}
                          color="primary.main"
                          sx={{ borderBottom: 1, borderColor: 'divider', pb: 0.35, mb: 0.35 }}
                        >
                          {new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
                            dateStyle: 'full',
                          }).format(new Date(item.createdAt))}
                        </Typography>
                      ) : null}
                      <Tooltip title={new Date(item.createdAt).toISOString()}>
                        <Box>
                          <Typography variant="body2">
                            {formatRelativeDate(item.createdAt)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {formatDate(item.createdAt)}
                          </Typography>
                        </Box>
                      </Tooltip>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" gap={1} alignItems="center">
                        <Box
                          sx={{
                            width: 34,
                            height: 34,
                            borderRadius: '50%',
                            overflow: 'hidden',
                            bgcolor: 'action.hover',
                            display: 'grid',
                            placeItems: 'center',
                            fontWeight: 800,
                          }}
                        >
                          {metaString(item, 'actorAvatarUrl') ? (
                            <Box
                              component="img"
                              src={metaString(item, 'actorAvatarUrl')}
                              alt={item.actorName || item.actorPhone || 'کاربر'}
                              sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            (item.actorName || item.actorPhone || '?').slice(0, 1)
                          )}
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={700} noWrap>
                            {item.actorName || item.actorPhone || 'کاربر ناشناس'}
                          </Typography>
                          {item.actorName && item.actorPhone ? (
                            <Typography variant="caption" color="text.secondary">
                              {item.actorPhone}
                            </Typography>
                          ) : null}
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={actionMeta[item.action].label}
                        color={actionMeta[item.action].color}
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={severityMeta[item.severity].label}
                        color={severityMeta[item.severity].color}
                        variant={item.suspicious ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" gap={1} alignItems="center">
                        {metaString(item, 'imageUrl') ? (
                          <Box
                            component="img"
                            src={metaString(item, 'imageUrl')}
                            alt={item.entityLabel || entityLabel(item.entity)}
                            sx={{
                              width: 38,
                              height: 38,
                              borderRadius: 1,
                              objectFit: 'cover',
                              border: 1,
                              borderColor: 'divider',
                            }}
                          />
                        ) : null}
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2">{entityLabel(item.entity)}</Typography>
                          <Typography variant="caption" color="text.secondary" noWrap>
                            {item.entity === 'variant'
                              ? metaString(item, 'productTitle') ||
                                item.entityLabel ||
                                item.entityId
                              : item.entityLabel || item.entityId || '—'}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 320, direction: 'rtl', textAlign: 'right' }}>
                      <Typography variant="body2" noWrap sx={{ textAlign: 'right' }}>
                        {item.summary ||
                          (item.changes?.length
                            ? `تغییر در ${item.changes
                                .slice(0, 4)
                                .map((change) => humanFieldLabel(change.field))
                                .join('، ')}${item.changes.length > 4 ? ' و موارد دیگر' : ''}`
                            : '—')}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Tooltip title="مشاهده">
                        <VisibilityRounded
                          fontSize="small"
                          role="button"
                          aria-label={`مشاهده جزئیات فعالیت ${item.id}`}
                          tabIndex={0}
                          sx={{ cursor: 'pointer' }}
                          onClick={() => setSelected(item)}
                        />
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
                {!isLoading && (data?.data?.length ?? 0) === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">فعالیتی یافت نشد.</Typography>
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {data && data.pagination.totalPages > 1 ? (
          <Stack alignItems="center" sx={{ py: 2 }}>
            <Pagination
              count={data.pagination.totalPages}
              page={page}
              onChange={(_, value) => setPage(value)}
              color="primary"
            />
          </Stack>
        ) : null}
      </Paper>

      <DetailDialog item={selected} onClose={() => setSelected(null)} />
    </Container>
  );
}
