'use client';
import { useQuestionCardController } from './questions-spec.question-card-controller';
import { renderQuestionCard } from './questions-spec.question-card-view';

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

// ─── QuestionCard ─────────────────────────────────────────────────────────────

export function QuestionCard({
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
  const model = useQuestionCardController({ question, vendorId, template, onAnswered });
  return renderQuestionCard(model);
}

// ─── Main component ───────────────────────────────────────────────────────────

export type FilterKey = 'all' | 'unanswered' | 'pending' | 'confirmed' | 'rejected';

export const FILTER_OPTIONS: {
  key: FilterKey;
  label: string;
  color: 'default' | 'warning' | 'info' | 'success' | 'error';
}[] = [
  { key: 'all', label: 'همه', color: 'default' },
  { key: 'unanswered', label: 'بی‌پاسخ', color: 'warning' },
  { key: 'pending', label: 'در حال بررسی', color: 'info' },
  { key: 'confirmed', label: 'تایید شده', color: 'success' },
  { key: 'rejected', label: 'رد شده', color: 'error' },
];

export default function QuestionsSpec({ vendorId }: { vendorId: string }) {
  const model = useQuestionsSpecController({ vendorId });
  return renderQuestionsSpec(model);
}
