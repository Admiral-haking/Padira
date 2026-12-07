'use client';
import { useQuestionsSpecController } from './questions-spec.questions-spec-controller';
import { renderQuestionsSpec } from './questions-spec.questions-spec-view';
import { RefreshButton } from '@/components/refresh';
import { PageJumper } from '@/components/search/pagination';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  Pagination,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import QuestionAnswerRoundedIcon from '@mui/icons-material/QuestionAnswerRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import PendingRoundedIcon from '@mui/icons-material/PendingRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { QuestionItem, QuestionsData } from './questions-spec-types';
import { formatDate, getAnswerState, ANSWER_STATUS } from './questions-spec-helpers';
import { FilterKey, FILTER_OPTIONS } from './questions-spec';

import type { useQuestionCardController } from './questions-spec.question-card-controller';

type Model = ReturnType<typeof useQuestionCardController>;

export function renderQuestionCard(model: Model) {
  const {
    question,
    vendorId,
    template,
    onAnswered,
    answerState,
    hasAnswer,
    needsAnswer,
    expanded,
    setExpanded,
    answerText,
    setAnswerText,
    sending,
    setSending,
    handleSend,
    borderColor,
  } = model;
  return (
    <Box sx={{ border: 1, borderColor, borderRadius: 2, overflow: 'hidden' }}>
      {/* Main row */}
      <Stack direction="row" gap={1.5} alignItems="flex-start" sx={{ p: 1.5 }}>
        {/* Product image */}
        {question.product?.photo && (
          <Tooltip title={question.product.title ?? ''}>
            <Box
              component="img"
              src={question.product.photo}
              loading="lazy"
              width={44}
              height={44}
              alt={question.product.title ?? ''}
              sx={{ borderRadius: 0.6, flexShrink: 0, cursor: 'pointer' }}
              onClick={() => question.product?.link && window.open(question.product.link, '_blank')}
            />
          </Tooltip>
        )}

        <Stack flex={1} spacing={0.5} minWidth={0}>
          {/* Product title */}
          {question.product?.title && (
            <Stack direction="row" gap={0.5} alignItems="center">
              <Typography
                variant="caption"
                color="primary.main"
                fontWeight={600}
                component="a"
                href={question.product.link}
                target="_blank"
                rel="noopener"
                sx={{ textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
              >
                {question.product.title}
              </Typography>
              <OpenInNewRoundedIcon sx={{ fontSize: 12, color: 'primary.main' }} />
            </Stack>
          )}

          {/* Question body */}
          <Stack direction="row" gap={0.75} alignItems="flex-start">
            <QuestionAnswerRoundedIcon
              fontSize="small"
              sx={{ color: hasAnswer ? 'success.main' : 'warning.main', mt: 0.2, flexShrink: 0 }}
            />
            <Typography
              variant="body2"
              color="text.primary"
              sx={{ lineHeight: 1.7, wordBreak: 'break-word' }}
            >
              {question.body}
            </Typography>
          </Stack>

          {/* Meta: user, date, status */}
          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
            {hasAnswer && answerState && (
              <Chip
                size="small"
                icon={
                  answerState === 'confirmed' ? (
                    <CheckCircleRoundedIcon />
                  ) : answerState === 'rejected' ? (
                    <ErrorRoundedIcon />
                  ) : (
                    <PendingRoundedIcon />
                  )
                }
                label={ANSWER_STATUS[answerState]?.label ?? answerState}
                color={ANSWER_STATUS[answerState]?.color ?? 'default'}
                variant={answerState === 'confirmed' ? 'filled' : 'outlined'}
              />
            )}
            {!hasAnswer && <Chip size="small" label="بی‌پاسخ" color="warning" variant="outlined" />}
            {question.user && (
              <Typography variant="caption" color="text.secondary">
                {question.user}
              </Typography>
            )}
            {question.date && (
              <Typography variant="caption" color="text.disabled">
                {formatDate(question.date)}
              </Typography>
            )}
          </Stack>

          {/* Existing answer body */}
          {question.answer?.body && (
            <Box
              sx={{
                mt: 0.5,
                p: 1,
                borderRadius: 1,
                border: '1px solid',
                borderColor:
                  answerState === 'confirmed'
                    ? 'success.light'
                    : answerState === 'rejected'
                      ? 'error.light'
                      : 'warning.light',
                bgcolor:
                  answerState === 'confirmed'
                    ? 'rgba(var(--mui-palette-success-mainChannel) / 0.06)'
                    : answerState === 'rejected'
                      ? 'rgba(var(--mui-palette-error-mainChannel) / 0.06)'
                      : 'rgba(var(--mui-palette-warning-mainChannel) / 0.06)',
              }}
            >
              <Typography
                variant="caption"
                fontWeight={600}
                color={
                  answerState === 'confirmed'
                    ? 'success.dark'
                    : answerState === 'rejected'
                      ? 'error.dark'
                      : 'warning.dark'
                }
              >
                پاسخ شما:
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                sx={{ lineHeight: 1.7, mt: 0.25 }}
              >
                {question.answer.body}
              </Typography>
              {question.answer.date && (
                <Typography
                  variant="caption"
                  color="text.disabled"
                  display="block"
                  sx={{ mt: 0.25 }}
                >
                  {formatDate(question.answer.date)}
                </Typography>
              )}
            </Box>
          )}

          {/* Rejected hint */}
          {answerState === 'rejected' && (
            <Typography variant="caption" color="error.main" sx={{ display: 'block', mt: 0.25 }}>
              پاسخ رد شد — لطفاً پاسخ جدیدی ارسال کنید
            </Typography>
          )}
        </Stack>

        {/* Expand button for answer form */}
        {needsAnswer && (
          <Tooltip
            title={
              expanded ? 'بستن فرم پاسخ' : answerState === 'rejected' ? 'پاسخ مجدد' : 'پاسخ دادن'
            }
          >
            <IconButton
              size="small"
              onClick={() => setExpanded((v) => !v)}
              sx={{ mt: 0.25, flexShrink: 0 }}
            >
              {answerState === 'rejected' ? (
                <ReplayRoundedIcon fontSize="small" color="error" />
              ) : (
                <Box
                  component={ExpandMoreRoundedIcon}
                  fontSize="small"
                  sx={{
                    transition: 'transform .2s',
                    transform: expanded ? 'rotate(180deg)' : 'none',
                  }}
                />
              )}
            </IconButton>
          </Tooltip>
        )}
      </Stack>

      {/* Inline answer form */}
      {needsAnswer && (
        <Collapse in={expanded}>
          <Divider />
          <Stack
            direction="row"
            gap={1}
            alignItems="flex-end"
            sx={{ p: 1.5, bgcolor: 'action.hover' }}
          >
            <TextField
              size="small"
              multiline
              minRows={2}
              maxRows={6}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="متن پاسخ خود را بنویسید..."
              fullWidth
              disabled={sending}
              slotProps={{ input: { dir: 'rtl' } }}
            />
            <Button
              variant="contained"
              color={answerState === 'rejected' ? 'error' : 'primary'}
              onClick={handleSend}
              disabled={sending || !answerText.trim()}
              sx={{ minWidth: 0, px: 1.5, py: 1 }}
              endIcon={
                sending ? <CircularProgress size={14} color="inherit" /> : <SendRoundedIcon />
              }
            >
              ارسال
            </Button>
          </Stack>
        </Collapse>
      )}
    </Box>
  );
}
