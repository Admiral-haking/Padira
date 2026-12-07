'use client';

import { Alert, Stack, Typography } from '@mui/material';
import { faNumber } from '@/components/admin/admin-tokens';

export type BulkApplyReport = {
  succeeded: number;
  partial: number;
  failed: Array<{ id: string; error?: string }>;
};

export function BulkApplyReportAlert({ report }: { report: BulkApplyReport | null | undefined }) {
  if (!report) return null;
  return (
    <Alert severity={report.failed.length ? 'warning' : 'success'}>
      <Typography variant="body2" fontWeight={700}>
        نتیجهٔ اعمال: {faNumber(report.succeeded)} کامل، {faNumber(report.partial)} ناقص،{' '}
        {faNumber(report.failed.length)} ناموفق
      </Typography>
      {report.failed.length > 0 && (
        <Stack gap={0.25} sx={{ mt: 0.75, maxHeight: 180, overflowY: 'auto' }}>
          {report.failed.slice(0, 50).map((item) => (
            <Typography key={`${item.id}-${item.error}`} variant="caption">
              {item.id}: {item.error || 'خطای نامشخص'}
            </Typography>
          ))}
        </Stack>
      )}
    </Alert>
  );
}
