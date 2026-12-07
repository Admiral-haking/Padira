'use client';

import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  ProductContentProposalDiff,
  type ProductContentReviewSection,
} from './ProductContentProposalDiff';

export type ProductCreationPlatform = 'digikala' | 'basalaam' | 'snapp';

export type ProductCreationAiProposal = {
  schemaVersion?: number;
  title?: string;
  model?: string;
  description?: string;
  advantages?: string[];
  disadvantages?: string[];
  usage?: string[];
  careInstructions?: string[];
  packageContents?: string[];
  specifications?: Array<{ key: string; label: string; value: string }>;
  seoTitle?: string;
  seoDescription?: string;
  imageAlt?: Array<{ imageRef: string; text: string }>;
  attributeSuggestions?: unknown[];
  evidence?: Array<{ path: string; factIds: string[]; confidence: string }>;
  needsReview?: Array<{ path: string; reason: string; severity: string }>;
  quality?: {
    valid: boolean;
    score: number;
    issues: Array<{ path: string; message?: string; reason?: string; severity: string }>;
  };
  requestId?: string;
  fingerprint?: string;
  warnings?: string[];
};

export type ProductCreationAiContext = {
  sources?: string[];
  warnings?: string[];
  rules?: {
    selection?: unknown;
    configuredVendors?: Array<{
      platformLabel?: string;
      service?: string;
      vendors?: Array<{ labelFa?: string; value?: string } | string>;
    }>;
  };
};

type ProductCreationAiPanelProps = {
  platform: ProductCreationPlatform;
  vendorId: string;
  categoryId: string;
  instruction: string;
  proposal: ProductCreationAiProposal | null;
  aiContext: ProductCreationAiContext | null;
  aiLoading: boolean;
  quality: ProductCreationAiProposal['quality'] | null;
  approvalSection: ProductContentReviewSection | null;
  onInstructionChange: (value: string) => void;
  onAnalyze: () => void;
  onApproveSection: (section: ProductContentReviewSection) => void;
};

export function ProductCreationAiPanel({
  platform,
  vendorId,
  categoryId,
  instruction,
  proposal,
  aiContext,
  aiLoading,
  quality,
  approvalSection,
  onInstructionChange,
  onAnalyze,
  onApproveSection,
}: ProductCreationAiPanelProps) {
  const [reviewSection, setReviewSection] = useState<ProductContentReviewSection>('sales');

  return (
    <Card variant="outlined" sx={{ borderColor: 'primary.main' }}>
      <CardContent>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2}>
            <Typography variant="h6">۱. تحلیل هوشمند</Typography>
            <Chip label="DeepSeek · پیشنهاد بدون ذخیره خودکار" color="info" variant="outlined" />
          </Stack>
          <TextField
            label="توضیح محصول یا دستور ساخت"
            value={instruction}
            onChange={(event) => onInstructionChange(event.target.value)}
            multiline
            minRows={3}
            placeholder="مثلاً: کفش زنانه مشکی، سایزهای ۳۸ تا ۴۱، توضیحات فروشگاهی دقیق تولید کن"
          />
          <Button variant="contained" onClick={onAnalyze} disabled={aiLoading}>
            {aiLoading ? 'در حال تحلیل…' : 'تحلیل و پیشنهاد با هوش مصنوعی'}
          </Button>
          {proposal && (
            <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
              <Stack spacing={1}>
                <Typography fontWeight={700}>پیشنهاد آماده تأیید</Typography>
                <Typography>{proposal.title || 'بدون عنوان'}</Typography>
                <Typography variant="body2">
                  کیفیت سروری: {Math.round((quality?.score || 0) * 100)}٪ ·{' '}
                  {proposal.specifications?.length || 0} مشخصه پیشنهادی
                </Typography>
                {aiContext?.sources?.length ? (
                  <Alert severity="info">
                    قوانین مقصد از API خوانده شد: {aiContext.sources.join('، ')}
                  </Alert>
                ) : null}
                {aiContext?.rules?.configuredVendors?.length ? (
                  <Alert severity="info">
                    پنل‌ها و غرفه‌های قابل‌استفاده:{' '}
                    {aiContext.rules.configuredVendors
                      .map(
                        (item) =>
                          `${item.platformLabel || item.service}: ${
                            (item.vendors || [])
                              .map((vendor) =>
                                typeof vendor === 'string'
                                  ? vendor
                                  : vendor.labelFa || vendor.value || '',
                              )
                              .join('، ') || 'ثبت نشده'
                          }`,
                      )
                      .join(' | ')}
                  </Alert>
                ) : null}
                {Boolean(aiContext?.rules?.selection) && (
                  <Typography variant="caption" color="text.secondary">
                    مقصد استعلام:{' '}
                    {platform === 'digikala'
                      ? 'دیجی‌کالا'
                      : platform === 'basalaam'
                        ? 'باسلام'
                        : 'اسنپ‌شاپ'}{' '}
                    / {vendorId || 'غرفه انتخاب نشده'} / دسته {categoryId || 'انتخاب نشده'}
                  </Typography>
                )}
                {aiContext?.warnings?.map((warning, index) => (
                  <Alert key={`context-${index}`} severity="warning">
                    {warning}
                  </Alert>
                ))}
                {proposal.warnings?.map((warning, index) => (
                  <Alert key={`proposal-${index}`} severity="warning">
                    {warning}
                  </Alert>
                ))}
                <ProductContentProposalDiff
                  proposal={proposal}
                  section={reviewSection}
                  onSectionChange={setReviewSection}
                  onApprove={onApproveSection}
                  approvalPending={approvalSection !== null}
                />
              </Stack>
            </Box>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
