'use client';
import { useTemplateCardController } from './sms-templates-field.template-card-controller';
import { renderTemplateCard } from './sms-templates-field.template-card-view';

import {
  AddRounded,
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  AutoAwesomeRounded,
  DeleteOutlineRounded,
  InfoOutlined,
  LocalShippingRounded,
  LoginRounded,
  NotificationsActiveRounded,
  PointOfSaleRounded,
  RateReviewRounded,
  ReceiptLongRounded,
  ShoppingBagRounded,
} from '@mui/icons-material';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  Divider,
  IconButton,
  Link,
  Paper,
  Stack,
  Tooltip,
  Typography,
  Grid,
} from '@mui/material';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { RHFAutocomplete, RHFTextField } from '@/components/hook-form';
import type { SiteConfigFormValues, SmsTemplateVariableFormValue } from '../site-config-form';
import type { SmsTemplatePreset } from '../sms-template-presets';
import { SMS_TEMPLATE_PRESETS } from '../sms-template-presets';

export interface SmsTemplatesFieldProps {
  disabled?: boolean;
}

export const GHASEDAK_DOC_URL = 'https://ghasedak.me/docs';

export const TEMPLATE_ICON_MAP: any = {
  loginCode: LoginRounded,
  orderConfirmation: ShoppingBagRounded,
  paymentReceipt: ReceiptLongRounded,
  orderProcessing: ShoppingBagRounded,
  shipmentTracking: LocalShippingRounded,
  orderCompleted: ShoppingBagRounded,
  reviewRequest: RateReviewRounded,
  stockNotification: NotificationsActiveRounded,
  walkInWelcome: PointOfSaleRounded,
};

export default function SmsTemplatesField({ disabled }: SmsTemplatesFieldProps) {
  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
      >
        <Box>
          <Typography variant="h6" fontWeight={600}>
            قالب‌های پیامک Ghasedak
          </Typography>
          <Typography variant="body2" color="text.secondary">
            برای هر سناریو مشخص کنید کدام قالب Ghasedak استفاده شود و paramهای آن با چه داده‌هایی پر
            شوند.
          </Typography>
        </Box>
        <Button
          component={Link}
          href={GHASEDAK_DOC_URL}
          target="_blank"
          rel="noopener noreferrer"
          variant="outlined"
          size="small"
          sx={{ whiteSpace: 'nowrap' }}
        >
          راهنمای Ghasedak
        </Button>
      </Stack>

      <Paper
        variant="outlined"
        sx={{ p: 1.5, bgcolor: 'rgba(var(--mui-palette-warning-lightChannel) / 0.12)' }}
      >
        <Typography variant="body2" color="text.secondary">
          قوانین قالب OTP قاصدک: قالب جدید باید پارامترهایی مثل %Code% داشته باشد؛ قالب قدیمی از
          %param1% تا %param10% استفاده می‌کند. متن قالب باید نام برند/خدمات را داشته باشد و
          پارامترها نباید شامل خط جدید، فاصله، زیرخط یا جداکننده باشند. اگر لینک می‌گذارید، لینک
          باید معتبر و از قبل در قاصدک احراز شده باشد.
        </Typography>
      </Paper>

      <Grid container spacing={2}>
        {SMS_TEMPLATE_PRESETS.map((preset) => (
          <Grid key={preset.kind} size={{ xs: 12, md: 6 }}>
            <TemplateCard preset={preset} disabled={disabled} />
          </Grid>
        ))}
      </Grid>
    </Stack>
  );
}

export interface TemplateCardProps {
  preset: SmsTemplatePreset;
  disabled?: boolean;
}

function TemplateCard({ preset, disabled }: TemplateCardProps) {
  const model = useTemplateCardController({ preset, disabled });
  return renderTemplateCard(model);
}
