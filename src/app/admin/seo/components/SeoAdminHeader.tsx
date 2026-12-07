'use client';

import { AutoAwesomeRounded, RefreshRounded, TrendingUpRounded } from '@mui/icons-material';
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';

export function SeoAdminHeader({
  loading,
  busy,
  onLoad,
  onAction,
  onFullAutomation,
}: {
  loading: boolean;
  busy: string | null;
  onLoad: () => void;
  onAction: (key: string, url: string, body?: unknown) => void;
  onFullAutomation: () => void;
}) {
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2}>
      <Box>
        <Typography variant="h4" fontWeight={900}>
          موتور سئوی خودکار
        </Typography>
        <Typography color="text.secondary" mt={1}>
          بهینه‌سازی خودکار متادیتا و داده ساختاریافته با DeepSeek و کلمات کلیدی ترند — اعمال خودکار
          با امکان بازگردانی. نقش ادمین فقط مانیتورینگ است.
        </Typography>
      </Box>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="flex-start">
        <Button startIcon={<RefreshRounded />} onClick={onLoad} disabled={loading}>
          بروزرسانی
        </Button>
        <Button
          variant="outlined"
          onClick={() => onAction('google', '/api/admin/seo/automation', { action: 'sync_google' })}
          disabled={busy !== null}
        >
          {busy === 'google' ? <CircularProgress size={16} /> : 'دریافت داده گوگل'}
        </Button>
        <Button
          variant="outlined"
          onClick={() => onAction('inspect', '/api/admin/seo/automation', { action: 'inspect' })}
          disabled={busy !== null}
        >
          {busy === 'inspect' ? <CircularProgress size={16} /> : 'بررسی ایندکس'}
        </Button>
        <Button
          variant="outlined"
          onClick={() => onAction('sitemap', '/api/admin/seo/automation', { action: 'sitemap' })}
          disabled={busy !== null}
        >
          {busy === 'sitemap' ? <CircularProgress size={16} /> : 'ارسال sitemap'}
        </Button>
        <Button
          variant="outlined"
          startIcon={busy === 'trends' ? <CircularProgress size={16} /> : <TrendingUpRounded />}
          onClick={() => onAction('trends', '/api/admin/seo/keywords')}
          disabled={busy !== null}
        >
          بروزرسانی ترندها
        </Button>
        <Button
          variant="contained"
          startIcon={
            busy === 'run' ? <CircularProgress size={16} color="inherit" /> : <AutoAwesomeRounded />
          }
          onClick={() => onAction('run', '/api/admin/seo/run', { batchSize: 30 })}
          disabled={busy !== null}
        >
          اجرای بهینه‌سازی
        </Button>
        <Button
          variant="contained"
          color="success"
          onClick={onFullAutomation}
          disabled={busy !== null}
        >
          {busy === 'full' ? (
            <>
              <CircularProgress size={16} color="inherit" sx={{ ml: 1 }} />
              در حال اجرا…
            </>
          ) : (
            'اتوماسیون کامل'
          )}
        </Button>
        <Button
          variant="outlined"
          onClick={() => onAction('suggest', '/api/admin/seo/suggestions', { batchSize: 8 })}
          disabled={busy !== null}
        >
          {busy === 'suggest' ? <CircularProgress size={16} /> : 'تولید پیشنهاد متن'}
        </Button>
        <Button
          variant="outlined"
          onClick={() => onAction('landing', '/api/admin/seo/landing', { limit: 3 })}
          disabled={busy !== null}
        >
          {busy === 'landing' ? <CircularProgress size={16} /> : 'ساخت صفحه فرود'}
        </Button>
      </Stack>
    </Stack>
  );
}
