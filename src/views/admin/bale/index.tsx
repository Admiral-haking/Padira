'use client';

import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest } from '@/utils/axios-request';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import {
  ChatRounded,
  CheckCircleRounded,
  LinkRounded,
  SendRounded,
  WarningAmberRounded,
} from '@mui/icons-material';
import type { ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { adminCardSx } from '@/components/admin/admin-tokens';

type BaleOverview = {
  config: {
    enabled: boolean;
    token: string;
    adminChatIds: string[];
    seniorAdminChatIds: string[];
    autoRegisterAdmins: boolean;
    sendPhotos: boolean;
    notifyStatusChanges: boolean;
    notifyCancellations: boolean;
    notifyLowStock: boolean;
    dailySummaryEnabled: boolean;
    messageTemplate: string;
  };
  webhook: {
    url?: string;
    pending_update_count?: number;
    last_error_message?: string;
    last_error_date?: number;
  } | null;
  stats: {
    totalLogs: number;
    sentLogs: number;
    failedLogs: number;
    lastSentAt: string | null;
    lastFailedAt: string | null;
  };
  logs: Array<{
    _id: string;
    dedupeKey: string;
    type: string;
    chatId: string;
    status: string;
    attempts: number;
    lastError?: string;
    sentAt?: string | null;
    payloadSummary?: string;
    createdAt?: string | null;
  }>;
};

type BaleLog = BaleOverview['logs'][number];
type FeatureItem = [string, boolean];

const fetcher = async (url: string): Promise<{ data: BaleOverview }> => {
  const res = await axiosRequest(url, { credentials: 'include' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'بارگیری اطلاعات بله ناموفق بود.');
  return json;
};

function formatDate(value?: string | null) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('fa-IR');
}

function statusLabel(value: string) {
  return (
    {
      sent: 'ارسال شد',
      failed: 'ناموفق',
      sending: 'در حال ارسال',
    }[value] ||
    value ||
    'نامشخص'
  );
}

function typeLabel(value: string) {
  return (
    {
      purchase: 'خرید',
      marketplace_purchase: 'خرید مارکت‌پلیس',
      invoice_status: 'وضعیت سفارش',
      invoice_progress: 'مرحله سفارش',
      low_stock: 'کمبود موجودی',
      daily_summary: 'خلاصه روزانه',
      manual: 'ارسال دستی',
    }[value] ||
    value ||
    'اعلان'
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box
          sx={{
            width: 42,
            height: 42,
            borderRadius: 2,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'rgba(var(--mui-palette-info-mainChannel) / 0.12)',
            color: 'info.dark',
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="h6" fontWeight={950}>
            {typeof value === 'number' ? value.toLocaleString('fa-IR') : value}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}

function BaleHeader({ isValidating, onRefresh }: { isValidating: boolean; onRefresh: () => void }) {
  return (
    <Paper
      elevation={0}
      sx={{
        ...adminCardSx,
        p: { xs: 2.5, md: 3.5 },
      }}
    >
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
        <Box>
          <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 1 }}>
            مرکز کنترل ربات بله
          </Typography>
          <Typography variant="h4" fontWeight={950} sx={{ mt: 0.5 }}>
            مدیریت ربات بله
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mt: 1, maxWidth: 760, lineHeight: 1.9 }}
          >
            وضعیت واقعی اتصال، وبهوک، قابلیت‌های فعال، ارسال دستی، تست عملیاتی و لاگ‌های ربات بله را
            یکجا می‌بینی. دستورهای داخل ربات هم کامل‌تر شده‌اند: <bdi>/help</bdi>،{' '}
            <bdi>/chatid</bdi>،<bdi>/status</bdi> و <bdi>/summary</bdi>.
          </Typography>
        </Box>
        <Stack spacing={1} alignItems={{ xs: 'stretch', md: 'flex-end' }}>
          <Button
            variant="contained"
            color="primary"
            onClick={onRefresh}
            startIcon={isValidating ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ borderRadius: 1, fontWeight: 900 }}
          >
            به‌روزرسانی
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}

function BaleLoadState({ error, isLoading }: { error: unknown; isLoading: boolean }) {
  return (
    <>
      {isLoading ? <LinearProgress /> : null}
      {error ? (
        <Alert severity="error">
          {error instanceof Error ? error.message : 'خطا در بارگیری بله'}
        </Alert>
      ) : null}
    </>
  );
}

function BaleStatsGrid({ overview }: { overview: BaleOverview }) {
  return (
    <Grid container spacing={1.5}>
      <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
        <StatCard
          icon={<CheckCircleRounded />}
          label="ادمین ارشد"
          value={overview.config.seniorAdminChatIds.length}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
        <StatCard
          icon={<ChatRounded />}
          label="چت ادمین"
          value={overview.config.adminChatIds.length}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
        <StatCard
          icon={<CheckCircleRounded />}
          label="ارسال موفق"
          value={overview.stats.sentLogs}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
        <StatCard
          icon={<WarningAmberRounded />}
          label="ارسال ناموفق"
          value={overview.stats.failedLogs}
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
        <StatCard
          icon={<LinkRounded />}
          label="صف وبهوک"
          value={Number(overview.webhook?.pending_update_count ?? 0)}
        />
      </Grid>
    </Grid>
  );
}

function BaleOperationsGrid({
  chatId,
  featureItems,
  onSendSummary,
  onChatIdChange,
  onManualSend,
  onRegisterWebhook,
  onTestBot,
  onTextChange,
  overview,
  sending,
  sendingSummary,
  settingWebhook,
  testing,
  text,
}: {
  chatId: string;
  featureItems: FeatureItem[];
  onSendSummary: () => void;
  onChatIdChange: (value: string) => void;
  onManualSend: () => void;
  onRegisterWebhook: () => void;
  onTestBot: () => void;
  onTextChange: (value: string) => void;
  overview: BaleOverview;
  sending: boolean;
  sendingSummary: boolean;
  settingWebhook: boolean;
  testing: boolean;
  text: string;
}) {
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, lg: 5 }}>
        <BaleStatusPanel
          featureItems={featureItems}
          onRegisterWebhook={onRegisterWebhook}
          onSendSummary={onSendSummary}
          onTestBot={onTestBot}
          overview={overview}
          sendingSummary={sendingSummary}
          settingWebhook={settingWebhook}
          testing={testing}
        />
      </Grid>
      <Grid size={{ xs: 12, lg: 7 }}>
        <BaleManualSendPanel
          chatId={chatId}
          onChatIdChange={onChatIdChange}
          onManualSend={onManualSend}
          onTextChange={onTextChange}
          sending={sending}
          text={text}
        />
      </Grid>
    </Grid>
  );
}

function BaleStatusPanel({
  featureItems,
  onRegisterWebhook,
  onSendSummary,
  onTestBot,
  overview,
  sendingSummary,
  settingWebhook,
  testing,
}: {
  featureItems: FeatureItem[];
  onRegisterWebhook: () => void;
  onSendSummary: () => void;
  onTestBot: () => void;
  overview: BaleOverview;
  sendingSummary: boolean;
  settingWebhook: boolean;
  testing: boolean;
}) {
  return (
    <Paper
      elevation={0}
      sx={{ p: 2.5, borderRadius: 3, border: 1, borderColor: 'divider', height: '100%' }}
    >
      <Stack spacing={2}>
        <Typography variant="h6" fontWeight={900}>
          وضعیت و قابلیت‌ها
        </Typography>
        <Alert severity={overview.config.token ? 'success' : 'warning'}>
          توکن: {overview.config.token ? 'تنظیم شده' : 'تنظیم نشده'}
        </Alert>
        <Alert severity={overview.webhook?.url ? 'success' : 'warning'}>
          وبهوک: {overview.webhook?.url || 'ثبت نشده'}
        </Alert>
        {overview.webhook?.last_error_message ? (
          <Alert severity="error">{overview.webhook.last_error_message}</Alert>
        ) : null}
        <BaleFeatureChips items={featureItems} />
        <BaleActionButtons
          onRegisterWebhook={onRegisterWebhook}
          onSendSummary={onSendSummary}
          onTestBot={onTestBot}
          sendingSummary={sendingSummary}
          settingWebhook={settingWebhook}
          testing={testing}
        />
      </Stack>
    </Paper>
  );
}

function BaleFeatureChips({ items }: { items: FeatureItem[] }) {
  return (
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
      {items.map(([label, enabled]) => (
        <Chip
          key={label}
          label={`${label}: ${enabled ? 'فعال' : 'غیرفعال'}`}
          color={enabled ? 'success' : 'default'}
          variant={enabled ? 'filled' : 'outlined'}
        />
      ))}
    </Stack>
  );
}

function BaleActionButtons({
  onRegisterWebhook,
  onSendSummary,
  onTestBot,
  sendingSummary,
  settingWebhook,
  testing,
}: {
  onRegisterWebhook: () => void;
  onSendSummary: () => void;
  onTestBot: () => void;
  sendingSummary: boolean;
  settingWebhook: boolean;
  testing: boolean;
}) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} useFlexGap flexWrap="wrap">
      <Button variant="outlined" disabled={testing} onClick={onTestBot}>
        تست ربات
      </Button>
      <Button variant="outlined" disabled={settingWebhook} onClick={onRegisterWebhook}>
        ثبت وبهوک
      </Button>
      <Button variant="outlined" disabled={sendingSummary} onClick={onSendSummary}>
        ارسال خلاصه
      </Button>
    </Stack>
  );
}

function BaleManualSendPanel({
  chatId,
  onChatIdChange,
  onManualSend,
  onTextChange,
  sending,
  text,
}: {
  chatId: string;
  onChatIdChange: (value: string) => void;
  onManualSend: () => void;
  onTextChange: (value: string) => void;
  sending: boolean;
  text: string;
}) {
  return (
    <Paper
      elevation={0}
      sx={{ p: 2.5, borderRadius: 3, border: 1, borderColor: 'divider', height: '100%' }}
    >
      <Stack spacing={2}>
        <Typography variant="h6" fontWeight={900}>
          ارسال دستی و هدف‌دار
        </Typography>
        <TextField
          label="چت‌آی‌دی مقصد"
          value={chatId}
          onChange={(event) => onChatIdChange(event.target.value)}
          helperText="اگر خالی بماند، پیام برای همه ادمین‌های بله فرستاده می‌شود."
        />
        <TextField
          label="متن پیام"
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          multiline
          minRows={6}
          helperText="برای تست واقعی متن، هشدار یا اطلاع‌رسانی دستی استفاده کن."
        />
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button
            variant="contained"
            onClick={onManualSend}
            startIcon={sending ? <CircularProgress size={16} color="inherit" /> : <SendRounded />}
            disabled={sending}
          >
            ارسال پیام
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}

function BaleAdminChats({
  chatIds,
  seniorChatIds = [],
}: {
  chatIds: string[];
  seniorChatIds?: string[];
}) {
  return (
    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, border: 1, borderColor: 'divider' }}>
      <Stack spacing={1.5}>
        <Typography variant="h6" fontWeight={900}>
          چت‌های ادمین ثبت‌شده
        </Typography>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          {chatIds.length ? (
            chatIds.map((id) => (
              <Chip key={id} label={seniorChatIds.includes(id) ? `${id} · ارشد` : id} />
            ))
          ) : (
            <Alert severity="warning">هنوز هیچ چت ادمینی برای بله ثبت نشده است.</Alert>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}

function BaleAdminChatEditor({
  value,
  onChange,
  onAdd,
  saving,
  role,
  onRoleChange,
}: {
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  saving: boolean;
  role: 'admin' | 'senior';
  onRoleChange: (value: 'admin' | 'senior') => void;
}) {
  return (
    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, border: 1, borderColor: 'divider' }}>
      <Stack spacing={1.5}>
        <Typography variant="h6" fontWeight={900}>
          افزودن ادمین بله
        </Typography>
        <Typography variant="body2" color="text.secondary">
          چت‌آی‌دی را از دستور <bdi>/chatid</bdi> ربات بله بردارید و اینجا ثبت کنید.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField
            fullWidth
            size="small"
            label="چت‌آی‌دی ادمین"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            inputProps={{ inputMode: 'numeric' }}
          />
          <TextField
            select
            size="small"
            label="نقش"
            value={role}
            onChange={(event) => onRoleChange(event.target.value as 'admin' | 'senior')}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="admin">ادمین اعلان‌ها</MenuItem>
            <MenuItem value="senior">ادمین ارشد</MenuItem>
          </TextField>
          <Button variant="contained" disabled={saving || !value.trim()} onClick={onAdd}>
            {saving ? <CircularProgress size={18} color="inherit" /> : 'ثبت ادمین'}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}

function BaleLogsTable({ logs }: { logs: BaleLog[] }) {
  return (
    <TableContainer
      component={Paper}
      elevation={0}
      sx={{ borderRadius: 3, border: 1, borderColor: 'divider', overflowX: 'auto' }}
    >
      <Table sx={{ minWidth: { xs: 760, md: 1100 }, tableLayout: 'fixed' }}>
        <TableHead>
          <TableRow>
            <TableCell>زمان</TableCell>
            <TableCell>نوع</TableCell>
            <TableCell>وضعیت</TableCell>
            <TableCell>چت</TableCell>
            <TableCell>خلاصه</TableCell>
            <TableCell>تلاش</TableCell>
            <TableCell>خطا</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {logs.map((log) => (
            <BaleLogRow key={log._id} log={log} />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function BaleLogRow({ log }: { log: BaleLog }) {
  return (
    <TableRow hover>
      <TableCell>{formatDate(log.createdAt)}</TableCell>
      <TableCell>{typeLabel(log.type)}</TableCell>
      <TableCell>
        <Chip
          size="small"
          label={statusLabel(log.status)}
          color={log.status === 'sent' ? 'success' : log.status === 'failed' ? 'error' : 'default'}
          variant={log.status === 'sent' ? 'filled' : 'outlined'}
        />
      </TableCell>
      <TableCell>{log.chatId}</TableCell>
      <TableCell sx={{ maxWidth: 280, wordBreak: 'break-word' }}>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {log.payloadSummary || log.dedupeKey}
        </Typography>
      </TableCell>
      <TableCell>{Number(log.attempts ?? 0).toLocaleString('fa-IR')}</TableCell>
      <TableCell sx={{ maxWidth: 320, wordBreak: 'break-word' }}>
        <Typography
          variant="caption"
          sx={{ overflowWrap: 'anywhere' }}
          color={log.lastError ? 'error.main' : 'text.secondary'}
        >
          {log.lastError || '—'}
        </Typography>
      </TableCell>
    </TableRow>
  );
}

export default function BaleAdminView() {
  const { data, error, isLoading, isValidating, mutate } = useRequestCache(
    '/api/admin/bale/overview',
    fetcher,
    { refreshInterval: 30_000 },
  );
  const [chatId, setChatId] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [testing, setTesting] = useState(false);
  const [settingWebhook, setSettingWebhook] = useState(false);
  const [sendingSummary, setSendingSummary] = useState(false);
  const [adminChatId, setAdminChatId] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<'admin' | 'senior'>('admin');

  const overview = data?.data;
  const featureItems = useMemo<FeatureItem[]>(
    () =>
      overview
        ? [
            ['اعلان خرید', overview.config.enabled],
            ['ثبت خودکار ادمین', overview.config.autoRegisterAdmins],
            ['ارسال عکس', overview.config.sendPhotos],
            ['تغییر وضعیت سفارش', overview.config.notifyStatusChanges],
            ['لغو و مرجوعی', overview.config.notifyCancellations],
            ['هشدار کمبود موجودی', overview.config.notifyLowStock],
            ['خلاصه روزانه', overview.config.dailySummaryEnabled],
          ]
        : [],
    [overview],
  );

  async function runAction(
    setter: (value: boolean) => void,
    request: () => Promise<Response>,
    successMessage: string,
  ): Promise<boolean> {
    setter(true);
    try {
      const response = await request();
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json?.error || successMessage);
      toast.success(successMessage);
      await mutate();
      return true;
    } catch (actionError) {
      toast.error(actionError instanceof Error ? actionError.message : 'عملیات بله ناموفق بود.');
      return false;
    } finally {
      setter(false);
    }
  }

  async function handleManualSend() {
    if (!text.trim()) {
      toast.error('متن پیام بله خالی است.');
      return;
    }
    await runAction(
      setSending,
      () =>
        axiosRequest('/api/admin/bale/send', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId, text }),
        }),
      'پیام بله ارسال شد.',
    );
  }

  function handleAddAdmin() {
    void runAction(
      setAddingAdmin,
      () =>
        axiosRequest('/api/admin/bale/admins', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId: adminChatId, role: adminRole }),
        }),
      'ادمین بله ثبت شد.',
    ).then((succeeded) => {
      if (succeeded) setAdminChatId('');
    });
  }

  function handleTestBot() {
    void runAction(
      setTesting,
      () =>
        axiosRequest('/api/admin/bale/test', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId: chatId.trim() || undefined }),
        }),
      'تست ربات بله ارسال شد.',
    );
  }

  function handleRegisterWebhook() {
    void runAction(
      setSettingWebhook,
      () => axiosRequest('/api/admin/bale/webhook', { method: 'POST', credentials: 'include' }),
      'وبهوک بله ثبت شد.',
    );
  }

  function handleSendSummary() {
    void runAction(
      setSendingSummary,
      () => axiosRequest('/api/admin/bale/summary', { method: 'POST', credentials: 'include' }),
      'خلاصه فروش امروز ارسال شد.',
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <BaleHeader isValidating={isValidating} onRefresh={() => void mutate()} />
        <BaleLoadState error={error} isLoading={isLoading} />

        {overview ? (
          <>
            <BaleStatsGrid overview={overview} />
            <BaleOperationsGrid
              chatId={chatId}
              featureItems={featureItems}
              onChatIdChange={setChatId}
              onManualSend={() => void handleManualSend()}
              onRegisterWebhook={handleRegisterWebhook}
              onSendSummary={handleSendSummary}
              onTestBot={handleTestBot}
              onTextChange={setText}
              overview={overview}
              sending={sending}
              sendingSummary={sendingSummary}
              settingWebhook={settingWebhook}
              testing={testing}
              text={text}
            />
            <BaleAdminChats
              chatIds={overview.config.adminChatIds}
              seniorChatIds={overview.config.seniorAdminChatIds}
            />
            <BaleAdminChatEditor
              value={adminChatId}
              onChange={setAdminChatId}
              onAdd={handleAddAdmin}
              saving={addingAdmin}
              role={adminRole}
              onRoleChange={setAdminRole}
            />
            <BaleLogsTable logs={overview.logs} />
          </>
        ) : null}
      </Stack>
    </Container>
  );
}
