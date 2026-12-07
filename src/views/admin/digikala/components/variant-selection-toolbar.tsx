import { Box, Button, LinearProgress, Stack, Typography } from '@mui/material';

export function VariantSelectionToolbar({
  selectedCount,
  bulkBusy,
  vendorId,
  bulkProgress,
  onClear,
  onActivate,
  onDeactivate,
}: {
  selectedCount: number;
  bulkBusy: boolean;
  vendorId: string;
  bulkProgress: { done: number; total: number } | null;
  onClear: () => void;
  onActivate: () => void;
  onDeactivate: () => void;
}) {
  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1, flexWrap: 'wrap' }}>
      <Typography variant="caption" color="text.secondary">
        {selectedCount > 0
          ? `${selectedCount.toLocaleString('fa-IR')} واریانت انتخاب شده`
          : 'واریانت‌ها را انتخاب کنید'}
      </Typography>
      <Button
        size="small"
        variant="outlined"
        color="success"
        disabled={bulkBusy || !vendorId || selectedCount === 0}
        onClick={onActivate}
      >
        فعال‌سازی انتخاب‌شده
      </Button>
      <Button
        size="small"
        variant="outlined"
        color="warning"
        disabled={bulkBusy || !vendorId || selectedCount === 0}
        onClick={onDeactivate}
      >
        غیرفعال‌سازی انتخاب‌شده
      </Button>
      {selectedCount > 0 && !bulkBusy && (
        <Button size="small" variant="text" onClick={onClear}>
          لغو انتخاب
        </Button>
      )}
      {bulkProgress && (
        <Stack direction="row" alignItems="center" gap={1} sx={{ minWidth: 160, flex: 1 }}>
          <Box flex={1}>
            <LinearProgress
              variant="determinate"
              value={
                bulkProgress.total ? Math.round((bulkProgress.done / bulkProgress.total) * 100) : 0
              }
            />
          </Box>
          <Typography variant="caption" color="text.secondary">
            {bulkProgress.done.toLocaleString('fa-IR')}/{bulkProgress.total.toLocaleString('fa-IR')}
          </Typography>
        </Stack>
      )}
    </Stack>
  );
}
