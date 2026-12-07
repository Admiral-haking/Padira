'use client';

import {
  Chip,
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';

export type Campaign = {
  _id: string;
  title: string;
  message: string;
  segment: string;
  status: 'scheduled' | 'sending' | 'completed' | 'failed' | 'cancelled';
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  createdAt: string;
};

const STATUS_LABEL: Record<Campaign['status'], string> = {
  scheduled: 'زمان‌بندی‌شده',
  sending: 'در حال ارسال',
  completed: 'انجام شد',
  failed: 'ناموفق',
  cancelled: 'لغو شد',
};

const STATUS_COLOR: Record<Campaign['status'], 'default' | 'success' | 'error' | 'warning'> = {
  scheduled: 'warning',
  sending: 'default',
  completed: 'success',
  failed: 'error',
  cancelled: 'default',
};

/**
 * What was sent, to whom, and how it went.
 *
 * Kept as its own panel because it answers a question the composer cannot:
 * "what did we send last time?" is the first thing asked when writing the next
 * campaign, and a partially-failed send needs to stay visible long after the
 * toast that announced it has gone.
 */
export default function CampaignHistory({
  campaigns,
  segments,
  onCancel,
}: {
  campaigns: Campaign[];
  segments: Record<string, string>;
  onCancel: (campaign: Campaign) => void;
}) {
  if (campaigns.length === 0) return null;

  return (
    <Paper elevation={0} sx={{ p: { xs: 1.5, md: 2.5 }, borderRadius: 2, boxShadow: 1 }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 2 }}>
        <HistoryRoundedIcon color="action" />
        <Typography variant="h6" fontWeight={900}>
          کمپین‌های اخیر
        </Typography>
      </Stack>

      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>عنوان</TableCell>
            <TableCell>مخاطبان</TableCell>
            <TableCell>ارسال‌شده</TableCell>
            <TableCell>وضعیت</TableCell>
            <TableCell>تاریخ</TableCell>
            <TableCell />
          </TableRow>
        </TableHead>
        <TableBody>
          {campaigns.map((campaign) => (
            <TableRow key={campaign._id}>
              <TableCell sx={{ maxWidth: 220 }}>
                <Typography variant="body2" fontWeight={700} noWrap>
                  {campaign.title}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  noWrap
                  sx={{ display: 'block' }}
                >
                  {campaign.message}
                </Typography>
              </TableCell>
              <TableCell>
                <Typography variant="caption">
                  {segments[campaign.segment] ?? campaign.segment}
                </Typography>
              </TableCell>
              <TableCell>
                {campaign.status === 'scheduled' ? (
                  <Button size="small" color="error" onClick={() => onCancel(campaign)}>
                    لغو
                  </Button>
                ) : null}
              </TableCell>
              <TableCell>
                {/* Sent vs total, because a partial send is the interesting case. */}
                {campaign.sentCount.toLocaleString('fa-IR')} /{' '}
                {campaign.recipientCount.toLocaleString('fa-IR')}
                {campaign.failedCount > 0 && (
                  <Typography variant="caption" color="error" sx={{ display: 'block' }}>
                    {campaign.failedCount.toLocaleString('fa-IR')} ناموفق
                  </Typography>
                )}
              </TableCell>
              <TableCell>
                <Chip
                  size="small"
                  color={STATUS_COLOR[campaign.status]}
                  label={STATUS_LABEL[campaign.status]}
                />
              </TableCell>
              <TableCell>
                <Typography variant="caption" color="text.secondary">
                  {new Date(campaign.createdAt).toLocaleDateString('fa-IR')}
                </Typography>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}
