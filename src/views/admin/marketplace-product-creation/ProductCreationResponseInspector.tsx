'use client';

import { Alert, Box, Stack, Typography } from '@mui/material';
import type { ProviderResponseEvidence } from '@/services/marketplace/product-creation/provider-response-evidence';
import { buildResponseView } from '@/services/marketplace/product-creation/response-view';

export function ProductCreationResponseInspector({
  evidence,
}: {
  evidence?: ProviderResponseEvidence | null;
}) {
  if (!evidence) return null;
  const view = buildResponseView(evidence);
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }} dir="rtl">
      <Stack spacing={1}>
        <Typography variant="subtitle2" fontWeight={800}>
          جزئیات پاسخ پلتفرم
        </Typography>
        <Alert severity={view.severity} role={view.severity === 'error' ? 'alert' : 'status'}>
          {view.title}
        </Alert>
        <Stack spacing={0.5}>
          {view.lines.map((line) => (
            <Typography key={line} variant="caption" sx={{ overflowWrap: 'anywhere' }}>
              {line}
            </Typography>
          ))}
        </Stack>
      </Stack>
    </Box>
  );
}
