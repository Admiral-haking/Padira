'use client';

import { Alert, AlertTitle } from '@/components/ui/alert';
import { faNumber } from '@/components/admin/admin-tokens';

export type BulkApplyReport = {
  succeeded: number;
  partial: number;
  failed: Array<{ id: string; error?: string }>;
};

export function BulkApplyReportAlert({ report }: { report: BulkApplyReport | null | undefined }) {
  if (!report) return null;
  return (
    <Alert
      role="alert"
      className={
        report.failed.length
          ? 'border-warning/30 bg-warning/5 text-foreground'
          : 'border-emerald-500/30 bg-emerald-500/5 text-foreground'
      }
    >
      <AlertTitle className="mb-1 font-bold">
        نتیجهٔ اعمال: {faNumber(report.succeeded)} کامل، {faNumber(report.partial)} ناقص،{' '}
        {faNumber(report.failed.length)} ناموفق
      </AlertTitle>
      {report.failed.length > 0 && (
        <div className="mt-2 max-h-[180px] space-y-1 overflow-y-auto">
          {report.failed.slice(0, 50).map((item) => (
            <p key={`${item.id}-${item.error}`} className="text-xs">
              {item.id}: {item.error || 'خطای نامشخص'}
            </p>
          ))}
        </div>
      )}
    </Alert>
  );
}
