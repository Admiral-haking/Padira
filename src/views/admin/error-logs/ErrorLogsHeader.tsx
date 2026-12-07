'use client';

import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { DeleteSweepRounded, DownloadRounded, RefreshRounded } from '@mui/icons-material';

type Props = {
  exportUrl: string;
  onRefresh: () => void;
  onShare: () => void;
  onCleanup: () => void;
};

export function ErrorLogsHeader({ exportUrl, onRefresh, onShare, onCleanup }: Props) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 2.5, md: 3.5 },
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
        <Box>
          <Typography variant="overline" color="text.secondary">
            Operations Error Log
          </Typography>
          <Typography variant="h4" fontWeight={950}>
            لاگ خطاهای پروژه
          </Typography>
          <Typography
            variant="body2"
            sx={{ mt: 1, maxWidth: 720, color: 'text.secondary', lineHeight: 1.9 }}
          >
            خطاهای مهم API، پرداخت، sync و مارکت‌پلیس‌ها اینجا ذخیره می‌شوند تا ردشان در console گم
            نشود.
          </Typography>
        </Box>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          gap={1}
          alignItems={{ xs: 'stretch', sm: 'center' }}
        >
          <Button
            variant="contained"
            color="primary"
            startIcon={<RefreshRounded />}
            onClick={onRefresh}
            sx={{ borderRadius: 1, fontWeight: 900 }}
          >
            به‌روزرسانی
          </Button>
          <Button
            href={exportUrl}
            variant="outlined"
            color="primary"
            startIcon={<DownloadRounded />}
            sx={{ borderRadius: 1, fontWeight: 900 }}
          >
            خروجی CSV
          </Button>
          <Button
            href={exportUrl.replace('export=csv', 'export=json')}
            variant="outlined"
            color="primary"
            startIcon={<DownloadRounded />}
            sx={{ borderRadius: 1, fontWeight: 900 }}
          >
            خروجی JSON
          </Button>
          <Button
            href={exportUrl.replace('export=csv', 'export=text')}
            variant="outlined"
            color="primary"
            startIcon={<DownloadRounded />}
            sx={{ borderRadius: 1, fontWeight: 900 }}
          >
            خروجی متن
          </Button>
          <Button
            variant="outlined"
            color="primary"
            onClick={onShare}
            sx={{ borderRadius: 1, fontWeight: 900 }}
          >
            اشتراک فیلترها
          </Button>
          <Button
            variant="outlined"
            color="primary"
            startIcon={<DeleteSweepRounded />}
            onClick={onCleanup}
            sx={{ borderRadius: 1, fontWeight: 900 }}
          >
            پاکسازی حل‌شده‌های قدیمی
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
