import { TableCell } from '@/components/ui/table';
import { formatDate, formatRelativeDate } from './error-logs-helpers';

type ErrorLogTimestampCellProps = {
  createdAt: string;
  showDay: boolean;
};

export function ErrorLogTimestampCell({ createdAt, showDay }: ErrorLogTimestampCellProps) {
  const parsedDate = new Date(createdAt);
  const isoDate = Number.isNaN(parsedDate.getTime()) ? 'نامشخص' : parsedDate.toISOString();

  return (
    <TableCell className="whitespace-nowrap text-end">
      {showDay ? (
        <p className="mb-1 border-b border-border pb-1 text-xs font-bold text-primary">
          {new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'full' }).format(parsedDate)}
        </p>
      ) : null}
      <div title={formatDate(createdAt) + ' | ' + isoDate}>
        <p className="text-sm">{formatRelativeDate(createdAt)}</p>
        <p className="text-xs text-muted-foreground">{formatDate(createdAt)}</p>
      </div>
    </TableCell>
  );
}
