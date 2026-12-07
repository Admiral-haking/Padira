'use client';
import { useReviewPageController } from './index.review-page-controller';
import { renderReviewPage } from './index.review-page-view';

import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  Container,
  Divider,
  Rating,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import Link from 'next/link';

export type ReviewLine = {
  lineKey: string;
  productTitle: string;
  productSlug: string;
  variantSummary?: string;
  sku?: string;
  alreadyReviewed: boolean;
};

export type VerificationState = {
  invoiceNumber: string;
  customerName?: string;
  lines: ReviewLine[];
};

export type ReviewValue = { rating: number; comment: string };

export interface ReviewPageProps {
  token: string;
}

export const layoutStyles = {
  borderRadius: 1,
  border: '1px solid',
  borderColor: 'divider',
  bgcolor: 'background.paper',
};

export const ERROR_MESSAGES: Record<string, string> = {
  expired: 'اعتبار این لینک به پایان رسیده است.',
  already_submitted: 'این لینک قبلا استفاده شده است.',
  not_found: 'درخواست معتبر یافت نشد.',
  invoice_missing: 'فاکتور مرتبط پیدا نشد.',
};

export function getErrorMessage(value: unknown): string {
  if (typeof value === 'string' && ERROR_MESSAGES[value]) {
    return ERROR_MESSAGES[value];
  }
  if (typeof value === 'string') {
    return value;
  }
  return 'خطا در پردازش درخواست.';
}

export async function readJsonSafe(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export default function ReviewPage({ token }: ReviewPageProps) {
  const model = useReviewPageController({ token });
  return renderReviewPage(model);
}
