'use client';

import { axiosRequest } from '@/utils/axios-request';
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

export function useQuestionCardController({
  question,
  vendorId,
  template,
  onAnswered,
}: {
  question: QuestionItem;
  vendorId: string;
  template: string;
  onAnswered: (id: number) => void;
}) {
  const answerState = getAnswerState(question);
  const hasAnswer = answerState !== null;
  const needsAnswer = !hasAnswer || answerState === 'rejected';

  const [expanded, setExpanded] = useState(false);
  const [answerText, setAnswerText] = useState(template);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (needsAnswer && !answerText) setAnswerText(template);
  }, [template, needsAnswer]);

  function handleSend() {
    const text = answerText.trim();
    if (!text) {
      toast.error('متن پاسخ خالی است');
      return;
    }
    setSending(true);
    axiosRequest(
      `/api/digikala/open-api/questions/answer?vendorId=${encodeURIComponent(vendorId)}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ question_id: question.id, answer: text }),
      },
    )
      .then(async (r) => {
        const json = await r.json().catch(() => null);
        if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
        return json;
      })
      .then(() => {
        toast.success('پاسخ ارسال شد — در انتظار تایید دیجی‌کالا');
        onAnswered(question.id);
        setExpanded(false);
      })
      .catch((err) => {
        toast.error(`خطا در ارسال پاسخ: ${err.message}`);
      })
      .finally(() => setSending(false));
  }

  const borderColor =
    answerState === 'confirmed'
      ? 'success.light'
      : answerState === 'rejected'
        ? 'error.light'
        : answerState === 'pending'
          ? 'warning.light'
          : 'grey.300';

  return {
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
  };
}
