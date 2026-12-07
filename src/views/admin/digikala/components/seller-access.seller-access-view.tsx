'use client';

import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  LinearProgress,
  Skeleton,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import WebhookRoundedIcon from '@mui/icons-material/WebhookRounded';

import type { useSellerAccessController } from './seller-access.seller-access-controller';

type Model = ReturnType<typeof useSellerAccessController>;

function ScopesCard({ scopes }: { scopes: Model['scopes'] }) {
  return (
    <Card variant="outlined" sx={{ flex: 1 }}>
      <CardContent>
        <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 1.5 }}>
          <KeyRoundedIcon color="primary" />
          <Typography variant="subtitle1" fontWeight={700}>
            دسترسی‌های سرویس (Scopes)
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          این فهرست، همهٔ دسترسی‌های تعریف‌شده در سرویس دیجی‌کالا است؛ فعال‌بودن هر مورد برای این
          حساب باید از سوی دیجی‌کالا تأیید شده باشد. خطای ۴۰۳ روی یک بخش یعنی همان Scope فعال نیست.
        </Typography>
        <Stack divider={<Divider />} sx={{ mt: 1 }}>
          {scopes.map((scope) => (
            <Stack key={scope.key} spacing={0.3} sx={{ py: 1 }}>
              <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap">
                <Typography variant="body2" fontWeight={600}>
                  {scope.title ?? scope.key}
                </Typography>
                <Chip
                  size="small"
                  variant="outlined"
                  color={scope.access === 'write' ? 'success' : 'default'}
                  label={scope.access === 'write' ? 'خواندن و نوشتن' : 'فقط خواندن'}
                />
                <Typography variant="caption" color="text.disabled" fontFamily="monospace">
                  {scope.key}
                </Typography>
              </Stack>
              {scope.description && (
                <Typography variant="caption" color="text.secondary">
                  {scope.description}
                </Typography>
              )}
            </Stack>
          ))}
          {!scopes.length && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
              فهرست دسترسی‌ها در دسترس نیست.
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

function WebhooksCard({ model }: { model: Model }) {
  const webhook = model.webhook;
  if (!webhook) {
    return (
      <Card variant="outlined" sx={{ flex: 1 }}>
        <CardContent>
          <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 1.5 }}>
            <WebhookRoundedIcon color="secondary" />
            <Typography variant="subtitle1" fontWeight={700}>
              وب‌هوک دیجی‌کالا
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            اطلاعات وب‌هوک در دسترس نیست.
          </Typography>
        </CardContent>
      </Card>
    );
  }

  const labels = webhook.all_event_types ?? {};
  const allowed = webhook.allowed_event_types ?? [];
  const active = webhook.active_event_types ?? [];
  const isActive = (webhook.activation_status ?? '').toLowerCase() === 'active';

  return (
    <Card variant="outlined" sx={{ flex: 1 }}>
      <CardContent>
        <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 1.5 }}>
          <WebhookRoundedIcon color="secondary" />
          <Typography variant="subtitle1" fontWeight={700}>
            وب‌هوک دیجی‌کالا
          </Typography>
          <Box flex="1 1 auto" />
          <Chip
            size="small"
            color={isActive ? 'success' : 'default'}
            variant="outlined"
            label={isActive ? 'فعال' : 'غیرفعال'}
          />
          <Switch
            size="small"
            checked={isActive}
            disabled={model.busy}
            onChange={(e) => model.setSubscriptionActive(e.target.checked)}
          />
        </Stack>

        <Stack divider={<Divider />}>
          {allowed.map((eventType) => {
            const isOn = active.includes(eventType);
            return (
              <Stack
                key={eventType}
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                gap={1}
                sx={{ py: 1 }}
              >
                <Stack flex={1} spacing={0.2} minWidth={0}>
                  <Typography variant="body2" fontWeight={600}>
                    {labels[eventType] ?? eventType}
                  </Typography>
                  <Typography variant="caption" color="text.disabled" fontFamily="monospace">
                    {eventType}
                  </Typography>
                </Stack>
                <Chip
                  size="small"
                  variant="outlined"
                  color={isOn ? 'success' : 'default'}
                  label={isOn ? 'دریافت می‌شود' : 'غیرفعال'}
                />
                <Button
                  size="small"
                  variant="outlined"
                  color={isOn ? 'error' : 'primary'}
                  disabled={model.busy}
                  onClick={() =>
                    isOn ? model.unsubscribe([eventType]) : model.subscribe([eventType])
                  }
                >
                  {isOn ? 'لغو اشتراک' : 'فعال‌سازی'}
                </Button>
              </Stack>
            );
          })}
          {!allowed.length && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
              رویدادی برای این حساب مجاز نشده است.
            </Typography>
          )}
        </Stack>

        {Object.keys(labels).filter((key) => !allowed.includes(key)).length > 0 && (
          <Box sx={{ mt: 1.5 }}>
            <Typography variant="caption" color="text.secondary">
              رویدادهای تعریف‌شده ولی غیرمجاز برای این حساب:
            </Typography>
            <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ mt: 0.5 }}>
              {Object.keys(labels)
                .filter((key) => !allowed.includes(key))
                .map((key) => (
                  <Chip
                    key={key}
                    size="small"
                    variant="outlined"
                    label={labels[key] ?? key}
                    disabled
                  />
                ))}
            </Stack>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

/** Scopes and the webhook subscription for this Digikala account. */
export function renderSellerAccess(model: Model) {
  if (model.loading && !model.scopes.length && !model.webhook) {
    return (
      <Stack spacing={2}>
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} height={200} sx={{ borderRadius: 2 }} />
        ))}
      </Stack>
    );
  }

  return (
    <Box>
      {model.loading && <LinearProgress sx={{ mb: 1.5 }} />}

      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
        <Typography variant="caption" color="text.secondary">
          دسترسی‌ها و رویدادهای وب‌هوک این حساب دیجی‌کالا
        </Typography>
        <RefreshButton disabled={model.loading || model.busy} onClick={model.load} />
      </Stack>

      {model.error && (
        <Typography variant="body2" color="error.main" sx={{ mb: 2 }}>
          {model.error}
        </Typography>
      )}

      <Card
        variant="outlined"
        sx={{
          mb: 2,
          borderColor: model.sellerCodeConfigured ? 'success.light' : 'warning.main',
          bgcolor: model.sellerCodeConfigured ? 'success.50' : 'warning.50',
        }}
      >
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} alignItems={{ sm: 'center' }}>
            <Box flex={1}>
              <Typography variant="subtitle1" fontWeight={700}>
                کد فروشندگی برای درخواست‌های Self Token
              </Typography>
              <Typography variant="caption" color="text.secondary">
                دیجی‌کالا این کد را در هدر هر درخواست اجباری کرده است. این کد مخصوص همین شعبه است و
                با SKU یا کد تأمین‌کننده یکی نیست.
              </Typography>
            </Box>
            <TextField
              size="small"
              label="کد فروشندگی"
              value={model.sellerCode}
              onChange={(event) => model.setSellerCode(event.target.value)}
              inputProps={{ dir: 'ltr', 'aria-label': 'کد فروشندگی دیجی‌کالا' }}
              sx={{ minWidth: { sm: 220 } }}
            />
            <Button
              variant="contained"
              onClick={model.saveSellerCode}
              disabled={model.savingSellerCode || !model.sellerCode.trim()}
            >
              {model.savingSellerCode ? 'در حال ذخیره...' : 'ذخیره کد'}
            </Button>
          </Stack>
          <Chip
            size="small"
            sx={{ mt: 1.25 }}
            color={model.sellerCodeConfigured ? 'success' : 'warning'}
            label={
              model.sellerCodeConfigured
                ? 'کد ثبت شده و آمادهٔ ارسال است'
                : 'کد ثبت نشده؛ همگام‌سازی دیجی‌کالا متوقف می‌ماند'
            }
          />
        </CardContent>
      </Card>

      <Stack direction={{ xs: 'column', md: 'row' }} gap={2} alignItems="stretch">
        <ScopesCard scopes={model.scopes} />
        <WebhooksCard model={model} />
      </Stack>
    </Box>
  );
}
