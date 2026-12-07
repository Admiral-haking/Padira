'use client';

import { Chip, Stack } from '@mui/material';
import type { TransferUiSummary } from '@/services/digikala/transfer-ui-state';

export function TransferStatusSummary({ summary }: { summary: TransferUiSummary }) {
  return (
    <Stack direction="row" flexWrap="wrap" gap={0.75} useFlexGap>
      <Chip
        size="small"
        color="success"
        label={`تأییدشده: ${summary.verified} از ${summary.total}`}
      />
      {summary.mismatched > 0 && (
        <Chip size="small" color="warning" label={`مغایرت read-back: ${summary.mismatched}`} />
      )}
      {summary.pending > 0 && (
        <Chip size="small" color="warning" label={`نیازمند بررسی مجدد: ${summary.pending}`} />
      )}
      {summary.active > 0 && (
        <Chip size="small" color="info" label={`در حال پردازش: ${summary.active}`} />
      )}
      {summary.failed > 0 && (
        <Chip size="small" color="error" label={`ناموفق: ${summary.failed}`} />
      )}
      {summary.blocked > 0 && (
        <Chip size="small" color="warning" label={`نیازمند تکمیل: ${summary.blocked}`} />
      )}
    </Stack>
  );
}
