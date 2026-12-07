'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useState } from 'react';
import {
  VerificationState,
  ReviewValue,
  ReviewPageProps,
  getErrorMessage,
  readJsonSafe,
} from './index';

export function useReviewPageController({ token }: ReviewPageProps) {
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verification, setVerification] = useState<VerificationState | null>(null);
  const [values, setValues] = useState<Record<string, ReviewValue>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const pendingLines = useMemo(
    () => verification?.lines.filter((line) => !line.alreadyReviewed) ?? [],
    [verification],
  );

  const hasEditableLines = pendingLines.length > 0;
  const hasRatedLines = pendingLines.some((line) => (values[line.lineKey]?.rating ?? 0) >= 1);

  const handleLoad = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const response = await axiosRequest('/api/reviews/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const json = await readJsonSafe(response);
      if (!response.ok) {
        const message = getErrorMessage(json?.error ?? 'درخواست معتبر نیست.');
        setError(message);
        setVerification(null);
        return;
      }
      const data = json?.data as VerificationState | undefined;
      if (!data) {
        setError('پاسخ سرور معتبر نیست.');
        setVerification(null);
        return;
      }
      setVerification(data);
      const defaults: Record<string, ReviewValue> = {};
      data.lines.forEach((line) => {
        defaults[line.lineKey] = { rating: 0, comment: '' };
      });
      setValues(defaults);
      setNotice(`فاکتور ${data.invoiceNumber} بارگذاری شد.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در برقراری ارتباط با سرور';
      setError(getErrorMessage(message));
      setVerification(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!verification) return;
    setError(null);
    setNotice(null);
    const payloadReviews = verification.lines
      .filter((line) => !line.alreadyReviewed)
      .map((line) => {
        const value = values[line.lineKey] ?? { rating: 0, comment: '' };
        return {
          lineKey: line.lineKey,
          rating: value.rating ?? 0,
          comment: value.comment?.trim(),
        };
      })
      .filter((entry) => entry.rating >= 1);

    if (payloadReviews.length === 0) {
      setError('مورد جدیدی برای ثبت نظر وجود ندارد.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await axiosRequest('/api/reviews/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, reviews: payloadReviews }),
      });
      const json = await readJsonSafe(response);
      if (!response.ok) {
        const message = getErrorMessage(json?.error ?? 'ارسال نظر ناموفق بود.');
        setError(message);
        return;
      }
      setNotice('نظرات شما ثبت شد و پس از تایید در صفحه محصول نمایش داده می‌شود.');
      setVerification((prev) =>
        prev
          ? {
              ...prev,
              lines: prev.lines.map((line) =>
                line.alreadyReviewed ? line : { ...line, alreadyReviewed: true },
              ),
            }
          : prev,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ارسال نظر ناموفق بود.';
      setError(getErrorMessage(message));
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    void handleLoad();
  }, []);

  return {
    submitting,
    loading,
    verification,
    values,
    setValues,
    error,
    notice,
    hasEditableLines,
    hasRatedLines,
    handleLoad,
    handleSubmit,
  };
}
