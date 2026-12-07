'use client';

import { Box, TableCell, Tooltip, Typography } from '@mui/material';
import { formatDate, formatRelativeDate } from './error-logs-helpers';

type ErrorLogTimestampCellProps = {
  createdAt: string;
  showDay: boolean;
};

export function ErrorLogTimestampCell({ createdAt, showDay }: ErrorLogTimestampCellProps) {
  return (
    <TableCell sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
      {showDay ? (
        <Typography
          component="div"
          variant="caption"
          fontWeight={950}
          color="primary.main"
          sx={{ borderBottom: 1, borderColor: 'divider', pb: 0.35, mb: 0.35 }}
        >
          {new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'full' }).format(
            new Date(createdAt),
          )}
        </Typography>
      ) : null}
      <Tooltip title={`${formatDate(createdAt)} | ${new Date(createdAt).toISOString()}`}>
        <Box>
          <Typography variant="body2">{formatRelativeDate(createdAt)}</Typography>
          <Typography variant="caption" color="text.secondary">
            {formatDate(createdAt)}
          </Typography>
        </Box>
      </Tooltip>
    </TableCell>
  );
}
