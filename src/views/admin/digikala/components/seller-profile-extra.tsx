'use client';

import { useEffect, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  Link,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import { dgkGet } from './dgk-proxy';
import { InfoRow } from './seller-profile-blocks';

type Business = {
  business_type?: string;
  first_name?: string;
  last_name?: string;
  national_id?: string;
  register_phone?: string;
  mobile_phone?: string;
  email?: string;
  verification_status?: Record<string, boolean>;
  company_name?: string;
  company_type?: { key?: string; title?: string };
  company_registration_number?: string;
  company_national_id_number?: string;
  company_economic_number?: string;
  company_authorized_representative?: string;
};

type Documents = {
  business_type?: string;
  types?: { id?: number; text?: string; has_expired_date?: boolean }[];
  files?: Record<string, unknown>[];
};

type Training = {
  status?: string;
  date?: { date?: string };
  type?: string;
  has_finished_survey?: boolean;
  class_link?: string;
  tutorial_videos?: { title?: string; link?: string; duration?: string }[];
};

function verificationChips(status?: Record<string, boolean>) {
  if (!status) return null;
  const labels: Record<string, string> = {
    national_id: 'کد ملی',
    mobile_phone: 'موبایل',
    register_phone: 'تلفن ثبت‌نام',
    email: 'ایمیل',
    company_name: 'نام شرکت',
    company_type: 'نوع شرکت',
    company_registration_number: 'شماره ثبت',
    company_national_id_number: 'شناسه ملی',
    company_economic_number: 'کد اقتصادی',
    company_authorized_representative: 'نمایندهٔ مجاز',
  };
  return (
    <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ mt: 1 }}>
      {Object.entries(status).map(([key, ok]) => (
        <Chip
          key={key}
          size="small"
          variant="outlined"
          color={ok ? 'success' : 'warning'}
          label={`${labels[key] ?? key}: ${ok ? 'تأییدشده' : 'تأییدنشده'}`}
        />
      ))}
    </Stack>
  );
}

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card variant="outlined" sx={{ flex: 1 }}>
      <CardContent>
        <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 1.5 }}>
          {icon}
          <Typography variant="subtitle1" fontWeight={700}>
            {title}
          </Typography>
        </Stack>
        {children}
      </CardContent>
    </Card>
  );
}

/**
 * `GET /profile/business`, `GET /profile/document` and `GET /profile/training` —
 * the seller's legal identity, uploaded documents and training status.
 */
export default function SellerExtras({ vendorId }: { vendorId: string }) {
  const [business, setBusiness] = useState<Business | null>(null);
  const [documents, setDocuments] = useState<Documents | null>(null);
  const [training, setTraining] = useState<Training | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    Promise.allSettled([
      dgkGet<{ data?: { data?: Business } }>(vendorId, 'profile/business', {
        signal: ctrl.signal,
      }),
      dgkGet<{ data?: { data?: Documents } }>(vendorId, 'profile/document', {
        signal: ctrl.signal,
      }),
      dgkGet<{ data?: { data?: Training } }>(vendorId, 'profile/training', {
        signal: ctrl.signal,
      }),
    ])
      .then(([biz, doc, trn]) => {
        if (ctrl.signal.aborted) return;
        if (biz.status === 'fulfilled') setBusiness((biz.value?.data?.data ?? null) as Business);
        if (doc.status === 'fulfilled') setDocuments((doc.value?.data?.data ?? null) as Documents);
        if (trn.status === 'fulfilled') setTraining((trn.value?.data?.data ?? null) as Training);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [vendorId]);

  if (loading && !business && !documents && !training) {
    return (
      <Stack direction={{ xs: 'column', md: 'row' }} gap={2} sx={{ mt: 2 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} height={160} sx={{ borderRadius: 2, flex: 1 }} />
        ))}
      </Stack>
    );
  }

  const str = (value: unknown) => (value == null ? undefined : String(value));
  const isPrivate = (business?.business_type ?? '').toLowerCase() !== 'business';

  return (
    <Stack direction={{ xs: 'column', md: 'row' }} gap={2} sx={{ mt: 2 }} alignItems="stretch">
      {business && (
        <SectionCard title="اطلاعات هویتی و حقوقی" icon={<BadgeRoundedIcon color="primary" />}>
          <Stack divider={<Divider />}>
            <InfoRow label="نوع" value={isPrivate ? 'حقیقی' : 'حقوقی'} />
            <InfoRow
              label="نام"
              value={
                isPrivate
                  ? `${str(business.first_name) ?? ''} ${str(business.last_name) ?? ''}`.trim() ||
                    undefined
                  : str(business.company_name)
              }
            />
            <InfoRow label="تلفن ثبت‌نام" value={str(business.register_phone)} />
            <InfoRow label="موبایل" value={str(business.mobile_phone)} />
            <InfoRow label="ایمیل" value={str(business.email)} />
            <InfoRow label="کد ملی" value={str(business.national_id)} />
            {!isPrivate && (
              <>
                <InfoRow label="نوع شرکت" value={business.company_type?.title} />
                <InfoRow label="شماره ثبت" value={str(business.company_registration_number)} />
                <InfoRow label="شناسه ملی" value={str(business.company_national_id_number)} />
                <InfoRow label="کد اقتصادی" value={str(business.company_economic_number)} />
                <InfoRow
                  label="نمایندهٔ مجاز"
                  value={str(business.company_authorized_representative)}
                />
              </>
            )}
          </Stack>
          {verificationChips(business.verification_status)}
        </SectionCard>
      )}

      {documents && (
        <SectionCard title="مدارک" icon={<DescriptionRoundedIcon color="secondary" />}>
          <Typography variant="caption" color="text.secondary">
            مدارک مورد نیاز این نوع کسب‌وکار
          </Typography>
          <Stack spacing={0.5} sx={{ mt: 1 }}>
            {(documents.types ?? []).map((type) => (
              <Stack key={String(type.id)} direction="row" gap={1} alignItems="center">
                <Typography variant="body2">{type.text ?? `سند ${type.id}`}</Typography>
                {type.has_expired_date && (
                  <Chip size="small" variant="outlined" label="دارای تاریخ انقضا" />
                )}
              </Stack>
            ))}
            {!(documents.types ?? []).length && (
              <Typography variant="body2" color="text.secondary">
                مدرکی برای این حساب ثبت نشده است.
              </Typography>
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            فایل‌های بارگذاری‌شده: {(documents.files ?? []).length.toLocaleString('fa-IR')}
          </Typography>
        </SectionCard>
      )}

      {training && (
        <SectionCard title="آموزش" icon={<SchoolRoundedIcon color="info" />}>
          <Box>
            <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mb: 1 }}>
              <Chip
                size="small"
                color={training.status === 'finished' ? 'success' : 'info'}
                variant="outlined"
                label={training.status === 'finished' ? 'تکمیل‌شده' : (training.status ?? '—')}
              />
              {training.type && <Chip size="small" variant="outlined" label={training.type} />}
              {training.has_finished_survey && (
                <Chip size="small" variant="outlined" label="نظرسنجی تکمیل شده" />
              )}
            </Stack>
            {training.date?.date && (
              <Typography variant="caption" color="text.secondary" display="block">
                تاریخ: {String(training.date.date).slice(0, 10)}
              </Typography>
            )}
            {training.class_link && (
              <Link href={training.class_link} target="_blank" rel="noreferrer" variant="caption">
                پیوند کلاس
              </Link>
            )}
            {(training.tutorial_videos ?? []).length > 0 && (
              <Stack spacing={0.5} sx={{ mt: 1.5 }}>
                {(training.tutorial_videos ?? []).map((video, index) => (
                  <Link
                    key={`${video.link ?? index}`}
                    href={video.link}
                    target="_blank"
                    rel="noreferrer"
                    variant="body2"
                  >
                    {video.title ?? video.link}
                    {video.duration ? ` (${video.duration})` : ''}
                  </Link>
                ))}
              </Stack>
            )}
          </Box>
        </SectionCard>
      )}
    </Stack>
  );
}
