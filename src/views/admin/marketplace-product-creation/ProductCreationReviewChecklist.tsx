'use client';

import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { Box, Card, CardContent, Chip, IconButton, Stack, Typography } from '@mui/material';
import type { ProductCreationReviewItem } from './product-creation-workflow';

const STATUS_META = {
  ready: { label: 'آماده', color: 'success' as const, icon: CheckCircleOutlineIcon },
  attention: { label: 'نیازمند تکمیل', color: 'error' as const, icon: ErrorOutlineIcon },
  pending: { label: 'در انتظار بازبینی', color: 'warning' as const, icon: ScheduleIcon },
};

export function ProductCreationReviewChecklist({
  items,
  onSelectStep,
}: {
  items: ProductCreationReviewItem[];
  onSelectStep?: (step: number) => void;
}) {
  return (
    <Card variant="outlined" component="section" aria-labelledby="product-creation-checklist">
      <CardContent sx={{ p: { xs: 1.5, md: 2 } }}>
        <Stack spacing={1.25}>
          <Box>
            <Typography id="product-creation-checklist" variant="subtitle1" fontWeight={800}>
              چک‌لیست قبل از ثبت
            </Typography>
            <Typography variant="body2" color="text.secondary">
              قبل از ثبت، هر مقصد و واریانت جداگانه اعتبارسنجی و بعد با read-back تأیید می‌شود.
            </Typography>
          </Box>
          <Stack spacing={0.75}>
            {items.map((item) => {
              const meta = STATUS_META[item.status];
              const Icon = meta.icon;
              return (
                <Stack
                  key={item.id}
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  sx={{
                    p: 1,
                    borderRadius: 1.5,
                    bgcolor: item.status === 'ready' ? 'action.hover' : 'action.selected',
                    border: 1,
                    borderColor: item.status === 'ready' ? 'divider' : `${meta.color}.main`,
                    minWidth: 0,
                  }}
                >
                  <Icon color={meta.color} fontSize="small" aria-hidden="true" />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" fontWeight={700}>
                      {item.label}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', overflowWrap: 'anywhere' }}
                    >
                      {item.detail}
                    </Typography>
                  </Box>
                  <Chip size="small" color={meta.color} variant="outlined" label={meta.label} />
                  {onSelectStep ? (
                    <IconButton
                      size="small"
                      onClick={() => onSelectStep(item.step)}
                      aria-label={`باز کردن مرحله ${item.label}`}
                      sx={{ minWidth: 44, minHeight: 44 }}
                    >
                      <Typography component="span" variant="caption" fontWeight={800}>
                        باز
                      </Typography>
                    </IconButton>
                  ) : null}
                </Stack>
              );
            })}
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
