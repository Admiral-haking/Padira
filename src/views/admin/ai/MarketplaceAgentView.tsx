'use client';

import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Link,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { axiosRequest } from '@/utils/axios-request';

export default function MarketplaceAgentView() {
  const [marketplace, setMarketplace] = useState('digikala');
  const [instruction, setInstruction] = useState(
    'برای این کالا پیشنهاد ساخت محصول و واریانت‌ها را آماده کن.',
  );
  const [draftText, setDraftText] = useState(
    '{\n  "name": "",\n  "vendorId": "",\n  "categoryId": "",\n  "variants": [],\n  "imageUrls": []\n}',
  );
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function propose() {
    setError('');
    setResult(null);
    let draft: unknown;
    try {
      draft = JSON.parse(draftText);
    } catch {
      setError('JSON محصول معتبر نیست.');
      return;
    }
    if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
      setError('بدنهٔ محصول باید یک شیء JSON باشد.');
      return;
    }
    setLoading(true);
    try {
      const response = await axiosRequest('/api/ai/product-creation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ marketplace, instruction, draft }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(String(body.error || 'دریافت پیشنهاد ناموفق بود'));
      setResult(body);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'خطای ارتباط با دستیار');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box sx={{ p: { xs: 1.5, md: 4 }, maxWidth: 1100 }}>
      <Stack spacing={2.5}>
        <Stack spacing={0.75}>
          <Typography variant="h4" fontWeight={800}>
            دستیار ساخت محصول مارکت‌پلیس
          </Typography>
          <Typography color="text.secondary">
            Codex در صورت در دسترس نبودن DeepSeek به‌عنوان fallback پیشنهاد می‌دهد؛ هیچ ثبت یا تغییر
            موجودی بدون تأیید صریح انجام نمی‌شود.
          </Typography>
        </Stack>
        <Alert severity="info">
          پاسخ این صفحه پیشنهاد است. قبل از ثبت، draft، مقصد، قیمت، موجودی، تصاویر و read-back را در
          workflow ساخت محصول بررسی کنید.
        </Alert>
        <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 3 } }}>
          <Stack spacing={2}>
            <TextField
              select
              label="مقصد"
              value={marketplace}
              onChange={(event) => setMarketplace(event.target.value)}
            >
              <MenuItem value="digikala">دیجی‌کالا</MenuItem>
              <MenuItem value="basalaam">باسلام</MenuItem>
            </TextField>
            <TextField
              label="درخواست شما"
              multiline
              minRows={3}
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
            />
            <TextField
              label="دادهٔ اولیهٔ محصول (JSON)"
              multiline
              minRows={8}
              value={draftText}
              onChange={(event) => setDraftText(event.target.value)}
              inputProps={{ dir: 'ltr' }}
            />
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              alignItems={{ sm: 'center' }}
            >
              <Button variant="contained" onClick={propose} disabled={loading}>
                {loading ? 'در حال تحلیل…' : 'ساخت پیشنهاد'}
              </Button>
              <Link href="/admin/marketplace-product-creation" underline="hover">
                بازکردن workflow ساخت محصول
              </Link>
            </Stack>
          </Stack>
        </Paper>
        {error ? <Alert severity="error">{error}</Alert> : null}
        {result ? (
          <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 3 } }}>
            <Typography variant="h6" fontWeight={700} gutterBottom>
              نتیجهٔ پیشنهاد
            </Typography>
            <Box
              component="pre"
              sx={{
                m: 0,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                direction: 'ltr',
                fontSize: 13,
              }}
            >
              {JSON.stringify(result, null, 2)}
            </Box>
          </Paper>
        ) : null}
      </Stack>
    </Box>
  );
}
