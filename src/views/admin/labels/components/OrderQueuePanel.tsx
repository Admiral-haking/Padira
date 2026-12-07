'use client';

import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  DeleteOutlineRounded,
  DeleteSweepRounded,
  DownloadRounded,
  PrintRounded,
} from '@mui/icons-material';

import type { OrderLabelRow, OrderQueueItem } from '../labels-types';

type Props = {
  queue: OrderQueueItem[];
  totalLabels: number;
  issues: OrderLabelRow[];
  printing: boolean;
  setCopies: (orderId: string, copies: number) => void;
  removeFromQueue: (orderId: string) => void;
  clearQueue: () => void;
  print: () => void;
  downloadHtml: () => void;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

export default function OrderQueuePanel(props: Props) {
  const { queue, issues } = props;

  return (
    <Paper
      elevation={0}
      sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
    >
      <Stack spacing={1.5}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography variant="subtitle1" fontWeight={800}>
              صف چاپ بارنامه
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {fa(queue.length)} سفارش · {fa(props.totalLabels)} بارنامه
            </Typography>
          </Box>
          <Button
            size="small"
            color="error"
            startIcon={<DeleteSweepRounded />}
            disabled={!queue.length}
            onClick={props.clearQueue}
          >
            خالی کردن
          </Button>
        </Stack>

        {issues.length > 0 && (
          <Alert severity="warning" variant="outlined">
            <Typography variant="caption">
              {fa(issues.length)} سفارش نشانی یا نام گیرنده ندارد (مثلاً {issues[0].number}) — روی
              بارنامه جای گیرنده خالی می‌ماند.
            </Typography>
          </Alert>
        )}

        <Stack spacing={1} sx={{ pl: 0.5 }}>
          {queue.map((entry) => (
            <Stack
              key={entry.order.orderId}
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ px: 1.25, py: 1, borderRadius: 1.5, border: 1, borderColor: 'divider' }}
            >
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" fontWeight={700} sx={{ direction: 'ltr' }}>
                  {entry.order.number}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  {entry.order.recipient.name || '—'}
                </Typography>
              </Box>
              {entry.order.payOnDelivery && (
                <Chip size="small" color="warning" label="COD" sx={{ height: 20, fontSize: 11 }} />
              )}
              <TextField
                size="small"
                type="number"
                value={entry.copies}
                onChange={(event) =>
                  props.setCopies(entry.order.orderId, Number(event.target.value))
                }
                inputProps={{ min: 1, max: 99, style: { textAlign: 'center', width: 46 } }}
                label="تعداد"
                sx={{ '& .MuiInputBase-input': { py: 0.75 } }}
              />
              <Tooltip title="حذف از صف">
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => props.removeFromQueue(entry.order.orderId)}
                >
                  <DeleteOutlineRounded fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          ))}
          {queue.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
              از فهرست سفارش‌ها انتخاب کنید.
            </Typography>
          )}
        </Stack>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <Button
            variant="contained"
            size="large"
            fullWidth
            startIcon={<PrintRounded />}
            disabled={!props.totalLabels || props.printing}
            onClick={props.print}
          >
            چاپ {props.totalLabels ? `${fa(props.totalLabels)} بارنامه` : ''}
          </Button>
          <Button
            variant="outlined"
            size="large"
            startIcon={<DownloadRounded />}
            disabled={!props.totalLabels}
            onClick={props.downloadHtml}
            sx={{ whiteSpace: 'nowrap' }}
          >
            ذخیرهٔ فایل
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
