'use client';

import {
  TableContainer,
  Box,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';

export type RecentCustomerSession = {
  sessionId: string;
  visitorId: string;
  startedAt: string;
  lastSeenAt: string;
  source: string;
  referrer: string;
  landingPath: string;
  pages: string[];
  pageviews: number;
  durationLabel: string;
  device: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    phone: string;
    nationalId: string;
  } | null;
};

const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : dateFormatter.format(date);
}

export function RecentSessionsTable({ sessions }: { sessions: RecentCustomerSession[] }) {
  return (
    <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
      <Box sx={{ p: 2 }}>
        <Typography variant="h6" fontWeight={850}>
          سشن های اخیر
        </Typography>
      </Box>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>زمان</TableCell>
              <TableCell>منبع</TableCell>
              <TableCell>ورود</TableCell>
              <TableCell>صفحات</TableCell>
              <TableCell>مدت</TableCell>
              <TableCell>دستگاه</TableCell>
              <TableCell>کاربر</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sessions.map((item) => (
              <TableRow key={item.sessionId} hover>
                <TableCell>{formatDate(item.lastSeenAt)}</TableCell>
                <TableCell dir="ltr">{item.source}</TableCell>
                <TableCell dir="ltr" sx={{ maxWidth: 240 }}>
                  <Typography variant="body2">{item.landingPath || '-'}</Typography>
                  {item.referrer ? (
                    <Typography variant="caption" color="text.secondary">
                      {item.referrer}
                    </Typography>
                  ) : null}
                </TableCell>
                <TableCell sx={{ maxWidth: 360 }}>
                  <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                    {item.pages.map((page) => (
                      <Chip key={page} size="small" label={page} />
                    ))}
                  </Stack>
                </TableCell>
                <TableCell>{item.durationLabel}</TableCell>
                <TableCell>{item.device}</TableCell>
                <TableCell dir="ltr">
                  {item.user ? (
                    <Stack spacing={0.25}>
                      <Typography variant="body2" dir="rtl">
                        {item.user.name || 'کاربر سایت'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {item.user.phone || item.user.id}
                      </Typography>
                      {item.user.nationalId ? (
                        <Typography variant="caption" color="text.secondary">
                          کد ملی: {item.user.nationalId}
                        </Typography>
                      ) : null}
                    </Stack>
                  ) : (
                    '-'
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}
