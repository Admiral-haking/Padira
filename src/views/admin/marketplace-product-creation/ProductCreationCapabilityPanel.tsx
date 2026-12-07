import { Alert, Box, Card, CardContent, Chip, Divider, Stack, Typography } from '@mui/material';
import type {
  MarketplaceCapabilitySnapshot,
  ProductCreationPlatform,
} from '@/domain/product-creation';

const labels: Record<ProductCreationPlatform, string> = {
  digikala: 'دیجی‌کالا',
  basalaam: 'باسلام',
  snapp: 'اسنپ‌شاپ',
  tapin: 'تاپین',
  other: 'مارکت‌پلیس',
};

const priceUnits = {
  toman: 'تومان',
  rial: 'ریال',
  provider_defined: 'واحد مقصد',
} as const;

type Props = {
  platform: ProductCreationPlatform;
  capability?: MarketplaceCapabilitySnapshot;
  warnings?: string[];
  vendorId?: string;
};

export function ProductCreationCapabilityPanel({
  platform,
  capability,
  warnings = [],
  vendorId,
}: Props) {
  const directCreation = capability?.canCreateProduct === true;
  const snappUnsupported = platform === 'snapp' && !directCreation;
  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: 3,
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      <CardContent sx={{ p: { xs: 1.5, md: 2 } }}>
        <Stack spacing={1.25}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            gap={1}
          >
            <Box>
              <Typography variant="subtitle1" fontWeight={800}>
                قابلیت‌های {labels[platform]}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {vendorId
                  ? `فروشنده مقصد: ${vendorId}`
                  : 'پس از انتخاب فروشنده، قابلیت‌ها به‌روز می‌شوند.'}
              </Typography>
            </Box>
            <Chip
              size="small"
              color={snappUnsupported ? 'warning' : directCreation ? 'success' : 'default'}
              label={
                snappUnsupported
                  ? 'ساخت مستقیم پشتیبانی نمی‌شود'
                  : directCreation
                    ? 'ساخت و read-back فعال'
                    : 'نیازمند بررسی اتصال'
              }
            />
          </Stack>
          <Divider />
          <Stack direction="row" flexWrap="wrap" gap={0.75} useFlexGap>
            <Chip
              size="small"
              variant="outlined"
              label={`قیمت: ${priceUnits[capability?.priceUnit ?? 'provider_defined']}`}
            />
            <Chip
              size="small"
              variant="outlined"
              label={capability?.requiresReadback ? 'read-back اجباری' : 'read-back اختیاری'}
            />
            <Chip
              size="small"
              variant="outlined"
              label={capability?.canUpdateProduct ? 'ویرایش محصول' : 'ویرایش محصول غیرفعال'}
            />
            <Chip
              size="small"
              variant="outlined"
              label={capability?.supportsBulkActions ? 'عملیات گروهی' : 'عملیات گروهی محدود'}
            />
          </Stack>
          {snappUnsupported ? (
            <Alert severity="warning" sx={{ borderRadius: 2 }}>
              ساخت مستقیم محصول در اسنپ‌شاپ تا زمان تأیید endpoint رسمی فعال نیست. در این workflow
              فقط اتصال SKU موجود، پیش‌نمایش payload، به‌روزرسانی و read-back مجاز است.
            </Alert>
          ) : null}
          {warnings.slice(0, 3).map((warning) => (
            <Typography
              key={warning}
              variant="caption"
              color="text.secondary"
              sx={{ overflowWrap: 'anywhere' }}
            >
              {warning}
            </Typography>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
