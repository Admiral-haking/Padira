import { Box, Button, Chip, CircularProgress, Stack, TextField, Typography } from '@mui/material';

export type CallItem = {
  providerCallId: string;
  phoneNumber?: string;
  direction: string;
  status: string;
  providerCallDate?: string;
  durationSeconds?: number;
  talkSeconds?: number;
  extensionNumber?: string;
  hasRecording?: boolean;
};

const directionLabels: Record<string, string> = {
  incoming: 'ورودی',
  outgoing: 'خروجی',
  internal: 'داخلی',
  unknown: 'نامشخص',
};

const statusLabels: Record<string, string> = {
  answered: 'پاسخ داده‌شده',
  no_answer: 'بی‌پاسخ',
  busy: 'مشغول',
  failed: 'ناموفق',
  cancelled: 'لغوشده',
  unknown: 'نامشخص',
};

function duration(value?: number) {
  if (!Number.isFinite(value)) return '—';
  const seconds = Math.max(0, Math.round(value ?? 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function CallRow({ call }: { call: CallItem }) {
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      justifyContent="space-between"
      gap={1.5}
      sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}
    >
      <Box>
        <Typography fontWeight={700}>{call.phoneNumber || 'شماره مخفی'}</Typography>
        <Typography variant="body2" color="text.secondary">
          {call.providerCallDate || 'تاریخ نامشخص'} · داخلی {call.extensionNumber || '—'}
        </Typography>
      </Box>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        <Chip size="small" label={directionLabels[call.direction] || directionLabels.unknown} />
        <Chip
          size="small"
          color={
            call.status === 'answered' ? 'success' : call.status === 'failed' ? 'error' : 'default'
          }
          label={statusLabels[call.status] || statusLabels.unknown}
        />
        <Typography variant="body2">
          مدت {duration(call.durationSeconds)} / مکالمه {duration(call.talkSeconds)}
        </Typography>
        {call.hasRecording && (
          <Button
            size="small"
            component="a"
            href={`/api/admin/faratamas/recordings/${encodeURIComponent(call.providerCallId)}`}
            target="_blank"
          >
            پخش ضبط
          </Button>
        )}
      </Stack>
    </Stack>
  );
}

type FaratamasCallListProps = {
  calls: CallItem[];
  from: string;
  to: string;
  loading: boolean;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onRefresh: () => void;
};

export function FaratamasCallList({
  calls,
  from,
  to,
  loading,
  onFromChange,
  onToChange,
  onRefresh,
}: FaratamasCallListProps) {
  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
        <TextField
          label="از تاریخ (میلادی)"
          value={from}
          onChange={(event) => onFromChange(event.target.value)}
          size="small"
          fullWidth
        />
        <TextField
          label="تا تاریخ (میلادی)"
          value={to}
          onChange={(event) => onToChange(event.target.value)}
          size="small"
          fullWidth
        />
        <Button variant="contained" onClick={onRefresh} disabled={loading}>
          به‌روزرسانی
        </Button>
      </Stack>
      {loading && calls.length === 0 ? (
        <CircularProgress size={28} />
      ) : calls.length === 0 ? (
        <Typography color="text.secondary">تماسی برای نمایش وجود ندارد.</Typography>
      ) : (
        calls.map((call) => <CallRow key={call.providerCallId} call={call} />)
      )}
    </Stack>
  );
}

export function FaratamasJsonPanel({ value, fallback }: { value: unknown; fallback: unknown }) {
  return (
    <Box
      component="pre"
      sx={{ m: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', direction: 'ltr' }}
    >
      {JSON.stringify(value ?? fallback, null, 2)}
    </Box>
  );
}
