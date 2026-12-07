import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { buildAdminMetadata } from '@/lib/admin-metadata';

export async function generateMetadata() {
  return buildAdminMetadata('اتصال هوش مصنوعی');
}

export default function AiIntegrationPage() {
  const enabled = process.env.AI_INTEGRATION_ENABLED !== 'false';
  const scopes = (
    process.env.AI_INTEGRATION_SCOPES ??
    'integration:manifest,integration:schema,integration:catalog,integration:orders,integration:inventory,integration:health'
  )
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return (
    <Box sx={{ p: { xs: 1.5, md: 4 }, maxWidth: 900 }}>
      <Stack spacing={3}>
        <Typography variant="h4" fontWeight={800}>
          اتصال سامانه هوش مصنوعی
        </Typography>
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Chip
              label={enabled ? 'فعال' : 'غیرفعال'}
              color={enabled ? 'success' : 'default'}
              sx={{ width: 'fit-content' }}
            />
            <Typography>پروتکل: 1.0.0</Typography>
            <Typography>اکوسیستم: unified-commerce-ecosystem</Typography>
            <Typography>مؤلفه: padira-site</Typography>
            <Typography>
              Credential:{' '}
              {process.env.AI_INTEGRATION_API_KEY
                ? 'تنظیم شده — مقدار secret نمایش داده نمی‌شود'
                : 'تنظیم نشده'}
            </Typography>
            <Typography>Scopeها: {scopes.length ? scopes.join('، ') : 'تنظیم نشده'}</Typography>
            <Typography color="text.secondary">
              این صفحه فقط وضعیت اتصال را نمایش می‌دهد. عملیات نوشتن، چرخش credential و تغییر موجودی
              از طریق آن انجام نمی‌شود.
            </Typography>
          </Stack>
        </Paper>
      </Stack>
    </Box>
  );
}
