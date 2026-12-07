'use client';

import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Stack,
  Typography,
} from '@mui/material';

export type ProductFaqEntry = { question: string; answer: string };

type ProductFaqProps = {
  entries?: ProductFaqEntry[];
};

/**
 * Visible product FAQ accordion (backlog item 13). Reuses the same approved
 * question/answer pairs that already feed the schema.org FAQPage node, so the
 * on-page content and the structured data never diverge.
 */
export default function ProductFaq({ entries }: ProductFaqProps) {
  const items = (entries ?? []).filter((entry) => entry.question?.trim() && entry.answer?.trim());
  if (items.length === 0) {
    return null;
  }

  return (
    <Box
      component="section"
      aria-labelledby="product-faq-title"
      sx={{
        mt: { xs: 1.5, md: 2 },
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: 'divider',
        p: { xs: 1.25, md: 1.5 },
        bgcolor: 'background.paper',
      }}
    >
      <Stack direction="row" alignItems="center" gap={0.75} mb={0.75}>
        <HelpOutlineRoundedIcon color="primary" />
        <Typography id="product-faq-title" component="h2" variant="h6" fontWeight={700}>
          پرسش‌های پرتکرار درباره این کالا
        </Typography>
      </Stack>

      {items.map((item, index) => (
        <Accordion
          key={`${item.question}-${index}`}
          disableGutters
          elevation={0}
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1,
            mb: 0.5,
            '&:before': { display: 'none' },
          }}
        >
          <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ minHeight: 44 }}>
            <Typography fontWeight={700} variant="body2">
              {item.question}
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ pt: 0, pb: 1 }}>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
              {item.answer}
            </Typography>
          </AccordionDetails>
        </Accordion>
      ))}
    </Box>
  );
}
