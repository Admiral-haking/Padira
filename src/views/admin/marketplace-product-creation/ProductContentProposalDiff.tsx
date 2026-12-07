'use client';

import { Box, Button, Chip, Divider, Stack, Typography } from '@mui/material';

export type ProductContentReviewSection = 'sales' | 'seo' | 'specifications';

export type ProductContentReviewProposal = {
  title?: string;
  model?: string;
  description?: string;
  advantages?: string[];
  disadvantages?: string[];
  usage?: string[];
  careInstructions?: string[];
  packageContents?: string[];
  warnings?: string[];
  specifications?: Array<{ key: string; label: string; value: string }>;
  seoTitle?: string;
  seoDescription?: string;
  imageAlt?: Array<{ imageRef: string; text: string }>;
  evidence?: Array<{ path: string; factIds: string[]; confidence: string }>;
  needsReview?: Array<{ path: string; reason: string; severity: string }>;
};

type ProductContentProposalDiffProps = {
  proposal: ProductContentReviewProposal;
  section: ProductContentReviewSection;
  onSectionChange: (section: ProductContentReviewSection) => void;
  onApprove: (section: ProductContentReviewSection) => void;
  approvalPending?: boolean;
};

const sections: Array<{ value: ProductContentReviewSection; label: string }> = [
  { value: 'sales', label: 'محتوای فروش' },
  { value: 'seo', label: 'SEO و تصویر' },
  { value: 'specifications', label: 'مشخصات' },
];

function List({ items, empty = 'موردی پیشنهاد نشده است.' }: { items?: string[]; empty?: string }) {
  if (!items?.length) return <Typography color="text.secondary">{empty}</Typography>;
  return (
    <Stack component="ul" spacing={0.5} sx={{ m: 0, pl: 2.5 }}>
      {items.map((item, index) => (
        <Typography component="li" key={`${item}-${index}`} variant="body2">
          {item}
        </Typography>
      ))}
    </Stack>
  );
}

export function ProductContentProposalDiff({
  proposal,
  section,
  onSectionChange,
  onApprove,
  approvalPending = false,
}: ProductContentProposalDiffProps) {
  const reviewItems = proposal.needsReview ?? [];
  return (
    <Stack spacing={1.5} dir="rtl" aria-label="بازبینی پیشنهاد محتوای محصول">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        role="tablist"
        aria-label="بخش پیشنهاد"
      >
        {sections.map((item) => (
          <Button
            key={item.value}
            size="small"
            variant={section === item.value ? 'contained' : 'outlined'}
            role="tab"
            aria-selected={section === item.value}
            aria-label={`نمایش ${item.label}`}
            onClick={() => onSectionChange(item.value)}
          >
            {item.label}
          </Button>
        ))}
      </Stack>

      <Box sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
        <Stack spacing={1}>
          <Stack direction="row" justifyContent="space-between" gap={1}>
            <Typography fontWeight={700}>پیشنهاد جدید برای بررسی</Typography>
            <Chip size="small" label="بدون تغییر خودکار" color="warning" variant="outlined" />
          </Stack>
          {section === 'sales' ? (
            <Stack spacing={1}>
              <Typography>
                <strong>عنوان:</strong> {proposal.title || 'خالی'}
              </Typography>
              <Typography>
                <strong>مدل:</strong> {proposal.model || 'خالی'}
              </Typography>
              <Typography whiteSpace="pre-wrap">
                <strong>توضیحات:</strong> {proposal.description || 'خالی'}
              </Typography>
              <Divider />
              <Typography variant="subtitle2">مزیت‌ها</Typography>
              <List items={proposal.advantages} />
              <Typography variant="subtitle2">محدودیت‌ها</Typography>
              <List items={proposal.disadvantages} />
            </Stack>
          ) : null}
          {section === 'seo' ? (
            <Stack spacing={1}>
              <Typography>
                <strong>عنوان SEO:</strong> {proposal.seoTitle || 'خالی'}
              </Typography>
              <Typography whiteSpace="pre-wrap">
                <strong>توضیحات SEO:</strong> {proposal.seoDescription || 'خالی'}
              </Typography>
              <Typography variant="subtitle2">متن جایگزین تصاویر</Typography>
              <List
                items={(proposal.imageAlt ?? []).map((item) => `${item.imageRef}: ${item.text}`)}
              />
            </Stack>
          ) : null}
          {section === 'specifications' ? (
            <Stack spacing={1}>
              <Typography variant="subtitle2">نحوه استفاده</Typography>
              <List items={proposal.usage} />
              <Typography variant="subtitle2">مراقبت</Typography>
              <List items={proposal.careInstructions} />
              <Typography variant="subtitle2">محتویات بسته</Typography>
              <List items={proposal.packageContents} />
              <Typography variant="subtitle2">مشخصات فنی</Typography>
              <List
                items={(proposal.specifications ?? []).map(
                  (item) => `${item.label}: ${item.value}`,
                )}
              />
            </Stack>
          ) : null}
        </Stack>
      </Box>

      {reviewItems.length ? (
        <Box sx={{ p: 1.5, bgcolor: 'warning.50', borderRadius: 1 }}>
          <Typography variant="subtitle2" color="warning.dark">
            نیازمند بررسی
          </Typography>
          <List items={reviewItems.map((item) => `${item.path}: ${item.reason}`)} />
        </Box>
      ) : null}
      <Button
        variant="outlined"
        color="success"
        onClick={() => onApprove(section)}
        disabled={approvalPending}
        aria-label={`تأیید و اعمال ${sections.find((item) => item.value === section)?.label ?? 'بخش'}`}
      >
        {approvalPending ? 'در حال ثبت تأیید…' : 'تأیید و اعمال این بخش'}
      </Button>
    </Stack>
  );
}
