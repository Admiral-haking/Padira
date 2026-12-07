'use client';

import { useState } from 'react';
import axios from 'axios';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import QuestionAnswerRoundedIcon from '@mui/icons-material/QuestionAnswerRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { PublicQuestion } from '@/services/reviews/questionService';
import { formatReviewDate } from './view-client-helpers';

type ProductQuestionsProps = {
  productId: string;
  productSlug: string;
  productTitle: string;
  questions?: PublicQuestion[];
};

export default function ProductQuestions({
  productId,
  productSlug,
  productTitle,
  questions,
}: ProductQuestionsProps) {
  const [question, setQuestion] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const items = questions ?? [];

  const submit = async () => {
    const trimmed = question.trim();
    if (trimmed.length < 5 || status === 'sending') return;
    setStatus('sending');
    try {
      await axios.post('/api/product-questions', {
        productId,
        productSlug,
        productTitle,
        question: trimmed,
        askerName: name.trim() || undefined,
      });
      setStatus('sent');
      setQuestion('');
      setName('');
    } catch {
      setStatus('error');
    }
  };

  return (
    <Accordion
      disableGutters
      elevation={0}
      id="product-questions"
      sx={{
        mt: { xs: 1.5, md: 2 },
        borderRadius: 1,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        '&::before': { display: 'none' },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreRoundedIcon />}
        aria-controls="product-questions-content"
        id="product-questions-title"
        sx={{ px: { xs: 1.5, md: 2 }, minHeight: 48 }}
      >
        <Stack direction="row" alignItems="center" gap={1}>
          <ForumOutlinedIcon color="primary" />
          <Typography component="h2" variant="h6" fontWeight={700}>
            پرسش و پاسخ
          </Typography>
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ px: { xs: 1.5, md: 2 }, pt: 0, pb: 1.5 }}>
        {items.length > 0 ? (
          <Stack spacing={0.75} sx={{ mb: 1.5 }}>
            {items.map((item) => (
              <Box
                key={item.id}
                sx={{
                  p: 1,
                  borderRadius: 1,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              >
                <Stack direction="row" justifyContent="space-between" gap={1} flexWrap="wrap">
                  <Typography variant="body2" fontWeight={700}>
                    {item.askerName ? `${item.askerName}: ` : 'پرسش: '}
                    {item.question}
                  </Typography>
                  {item.answeredAt ? (
                    <Typography variant="caption" color="text.secondary">
                      {formatReviewDate(item.answeredAt)}
                    </Typography>
                  ) : null}
                </Stack>
                <Stack direction="row" spacing={1} sx={{ mt: 1 }} alignItems="flex-start">
                  <QuestionAnswerRoundedIcon fontSize="small" color="success" sx={{ mt: 0.25 }} />
                  <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.9 }}>
                    {item.answer}
                  </Typography>
                </Stack>
              </Box>
            ))}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            هنوز پرسشی برای این کالا ثبت نشده است. اولین پرسش را شما بپرسید.
          </Typography>
        )}

        {status === 'sent' ? (
          <Box
            sx={{
              p: 2,
              borderRadius: 1,
              bgcolor: 'rgba(var(--mui-palette-success-mainChannel) / 0.1)',
              border: '1px solid rgba(var(--mui-palette-success-mainChannel) / 0.16)',
            }}
          >
            <Typography variant="body2" color="success.main">
              پرسش شما ثبت شد و پس از بررسی و پاسخ کارشناسان نمایش داده می‌شود.
            </Typography>
          </Box>
        ) : (
          <Stack spacing={0.75}>
            <Typography variant="subtitle2" fontWeight={700}>
              پرسش خود را بپرسید
            </Typography>
            <TextField
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="نام (اختیاری)"
              size="small"
              fullWidth
            />
            <TextField
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="سوال خود درباره این کالا را بنویسید..."
              multiline
              minRows={2}
              size="small"
              fullWidth
              error={status === 'error'}
              helperText={
                status === 'error' ? 'ثبت پرسش با خطا مواجه شد. دوباره تلاش کنید.' : undefined
              }
            />
            <Button
              variant="contained"
              onClick={submit}
              disabled={question.trim().length < 5 || status === 'sending'}
              sx={{ alignSelf: 'flex-start', borderRadius: 1, px: 2, fontWeight: 700 }}
            >
              {status === 'sending' ? 'در حال ارسال...' : 'ثبت پرسش'}
            </Button>
          </Stack>
        )}
      </AccordionDetails>
    </Accordion>
  );
}
