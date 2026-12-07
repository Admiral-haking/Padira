'use client';

import { useState } from 'react';
import { axiosRequest } from '@/utils/axios-request';
import useRequestCache from '@/hooks/use-request-cache';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'sonner';
import Link from 'next/link';

type QuestionItem = {
  id: string;
  productSlug: string;
  productTitle?: string;
  question: string;
  askerName?: string;
  answer?: string;
  status: 'pending' | 'answered' | 'rejected';
  createdAt?: string | null;
};

type ApiResponse = { data?: QuestionItem[]; total?: number };

const fetcher = (url: string) =>
  axiosRequest(url, { credentials: 'include' }).then(async (res) => {
    if (!res.ok) throw new Error('خطا در دریافت پرسش‌ها');
    return (await res.json()) as ApiResponse;
  });

const STATUS_LABEL: Record<QuestionItem['status'], string> = {
  pending: 'در انتظار',
  answered: 'پاسخ‌داده‌شده',
  rejected: 'رد شده',
};

export default function ProductQuestionsAdminView() {
  const [status, setStatus] = useState<'pending' | 'answered' | 'rejected'>('pending');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const { data, error, isLoading, mutate } = useRequestCache<ApiResponse>(
    `/api/product-questions/manage?status=${status}`,
    fetcher,
    { revalidateOnFocus: false },
  );

  const act = async (id: string, action: 'answer' | 'reject' | 'pending') => {
    try {
      const body: Record<string, unknown> = { action };
      if (action === 'answer') {
        const answer = (drafts[id] ?? '').trim();
        if (answer.length < 1) {
          toast.error('متن پاسخ را وارد کنید.');
          return;
        }
        body.answer = answer;
      }
      const res = await axiosRequest(`/api/product-questions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('عملیات ناموفق بود');
      toast.success('به‌روزرسانی شد.');
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا رخ داد');
    }
  };

  const items = data?.data ?? [];

  return (
    <Box sx={{ py: 3 }}>
      <Typography variant="h5" fontWeight={800} gutterBottom>
        مدیریت پرسش و پاسخ محصولات
      </Typography>

      <Tabs value={status} onChange={(_e, val) => setStatus(val)} sx={{ mb: 2 }}>
        <Tab value="pending" label="در انتظار" />
        <Tab value="answered" label="پاسخ‌داده‌شده" />
        <Tab value="rejected" label="رد شده" />
      </Tabs>

      {error ? <Alert severity="error">دریافت پرسش‌ها با خطا مواجه شد.</Alert> : null}
      {isLoading ? (
        <Stack alignItems="center" py={6}>
          <CircularProgress />
        </Stack>
      ) : items.length === 0 ? (
        <Typography color="text.secondary" py={4}>
          موردی در این وضعیت وجود ندارد.
        </Typography>
      ) : (
        <Stack spacing={2}>
          {items.map((item) => (
            <Card key={item.id} variant="outlined">
              <CardContent>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  gap={1}
                  flexWrap="wrap"
                  mb={1}
                >
                  <Chip size="small" label={STATUS_LABEL[item.status]} />
                  <Link href={`/product/${item.productSlug}`} target="_blank">
                    <Typography variant="caption" color="primary">
                      {item.productTitle ?? item.productSlug}
                    </Typography>
                  </Link>
                </Stack>
                <Typography variant="body2" fontWeight={700}>
                  {item.askerName ? `${item.askerName}: ` : ''}
                  {item.question}
                </Typography>
                {item.answer ? (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    پاسخ: {item.answer}
                  </Typography>
                ) : null}

                {item.status !== 'answered' ? (
                  <TextField
                    fullWidth
                    size="small"
                    multiline
                    minRows={2}
                    placeholder="پاسخ کارشناس..."
                    value={drafts[item.id] ?? ''}
                    onChange={(e) => setDrafts((d) => ({ ...d, [item.id]: e.target.value }))}
                    sx={{ mt: 1.5 }}
                  />
                ) : null}

                <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap">
                  {item.status !== 'answered' ? (
                    <Button size="small" variant="contained" onClick={() => act(item.id, 'answer')}>
                      ثبت پاسخ و انتشار
                    </Button>
                  ) : null}
                  {item.status !== 'rejected' ? (
                    <Button size="small" color="error" onClick={() => act(item.id, 'reject')}>
                      رد
                    </Button>
                  ) : null}
                  {item.status !== 'pending' ? (
                    <Button size="small" color="inherit" onClick={() => act(item.id, 'pending')}>
                      بازگردانی به در انتظار
                    </Button>
                  ) : null}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}
    </Box>
  );
}
