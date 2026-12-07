'use client';

import {
  Alert,
  AlertTitle,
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

import { resolveLabelCode } from '../label-markup';
import { CODE_SOURCE_LABELS } from '../label-presets';
import type { LabelQueueItem, LabelSettings, LabelVariantRow } from '../labels-types';

type Props = {
  queue: LabelQueueItem[];
  settings: LabelSettings;
  totalLabels: number;
  issues: { item: LabelVariantRow; issue: string }[];
  printing: boolean;
  setCopies: (variantId: string, copies: number) => void;
  removeFromQueue: (variantId: string) => void;
  clearQueue: () => void;
  print: () => void;
  downloadHtml: () => void;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

function variantTraits(item: LabelVariantRow) {
  const parts = item.attributes.map((attr) => `${attr.label || attr.key}: ${attr.value}`);
  if (item.colorName && !item.attributes.some((attr) => attr.value === item.colorName)) {
    parts.unshift(`رنگ: ${item.colorName}`);
  }
  return parts.join(' · ');
}

function QueueRow({
  entry,
  code,
  onCopies,
  onRemove,
}: {
  entry: LabelQueueItem;
  code: string;
  onCopies: (value: number) => void;
  onRemove: () => void;
}) {
  const traits = variantTraits(entry.item);

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1}
      alignItems={{ xs: 'stretch', sm: 'center' }}
      sx={{
        px: 1.25,
        py: 1,
        borderRadius: 1.5,
        border: 1,
        borderColor: 'divider',
        minWidth: 0,
      }}
    >
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="body2" fontWeight={700} title={entry.item.title}>
          {entry.item.title}
        </Typography>
        <Typography
          variant="caption"
          color={traits ? 'text.secondary' : 'warning.main'}
          sx={{ display: 'block', mt: 0.35, overflowWrap: 'anywhere', lineHeight: 1.6 }}
        >
          {traits || 'واریانت بدون ویژگی ثبت‌شده'}
        </Typography>
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={0.5} sx={{ mt: 0.5 }}>
          <Chip
            size="small"
            variant="outlined"
            color={code ? 'default' : 'error'}
            label={code || 'کد ندارد'}
            sx={{
              height: 'auto',
              minHeight: 20,
              fontSize: 11,
              direction: 'ltr',
              '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
            }}
          />
          {entry.item.sku && (
            <Chip
              size="small"
              variant="outlined"
              label={`SKU ${entry.item.sku}`}
              sx={{
                height: 'auto',
                minHeight: 20,
                fontSize: 11,
                direction: 'ltr',
                '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
              }}
            />
          )}
        </Stack>
      </Box>
      <Stack direction="row" spacing={1} alignItems="center" justifyContent="flex-end">
        <TextField
          size="small"
          type="number"
          value={entry.copies}
          onChange={(event) => onCopies(Number(event.target.value))}
          inputProps={{ min: 1, max: 999, style: { textAlign: 'center', width: 52 } }}
          label="تعداد"
          sx={{ '& .MuiInputBase-input': { py: 0.75 } }}
        />
        <Tooltip title="حذف از صف">
          <IconButton size="small" color="error" onClick={onRemove}>
            <DeleteOutlineRounded fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
    </Stack>
  );
}

export default function LabelQueuePanel(props: Props) {
  const { queue, settings, issues } = props;

  return (
    <Paper
      elevation={0}
      sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
    >
      <Stack spacing={1.5}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Box>
            <Typography variant="subtitle1" fontWeight={800}>
              صف چاپ
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {fa(queue.length)} قلم · {fa(props.totalLabels)} لیبل · کد:{' '}
              {CODE_SOURCE_LABELS[settings.codeSource]}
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
            <AlertTitle sx={{ fontSize: 13, fontWeight: 800 }}>
              {fa(issues.length)} قلم بدون کد قابل چاپ
            </AlertTitle>
            <Typography variant="caption" component="div">
              {issues[0].issue} — مثلاً «{issues[0].item.title}». می‌توانید منبع کد را عوض کنید یا
              این اقلام را از صف بردارید؛ بقیه بدون مشکل چاپ می‌شوند.
            </Typography>
          </Alert>
        )}

        <Stack spacing={1} sx={{ pl: 0.5 }}>
          {queue.map((entry) => (
            <QueueRow
              key={entry.item.variantId}
              entry={entry}
              code={resolveLabelCode(entry.item, settings.codeSource)}
              onCopies={(value) => props.setCopies(entry.item.variantId, value)}
              onRemove={() => props.removeFromQueue(entry.item.variantId)}
            />
          ))}
          {queue.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
              از فهرست سمت راست کالا اضافه کنید یا از تب «لیبل‌خوان» بارکد بزنید.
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
            چاپ {props.totalLabels ? `${fa(props.totalLabels)} لیبل` : ''}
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
