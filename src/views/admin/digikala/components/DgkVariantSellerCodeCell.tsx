import { ContentCopyRounded, CheckCircleRounded } from '@mui/icons-material';
import { Chip, IconButton, Stack } from '@mui/material';

type Props = {
  existingSupplierCode: string;
  siteSupplierCode: string;
  registeredInDigikala: boolean;
  accountingCode: string;
  isActiveCodeRow: boolean;
  loading: boolean;
  onCopySiteCode: () => void;
  onCopyAccountingCode: () => void;
};

export function DgkVariantSellerCodeCell({
  existingSupplierCode,
  siteSupplierCode,
  registeredInDigikala,
  accountingCode,
  isActiveCodeRow,
  loading,
  onCopySiteCode,
  onCopyAccountingCode,
}: Props) {
  if (registeredInDigikala) {
    return (
      <Stack gap={0.75} alignItems="flex-start">
        <Chip
          color="success"
          icon={<CheckCircleRounded />}
          label="ثبت‌شده در دیجی‌کالا"
          title="کد فروشنده از پاسخ دیجی‌کالا دریافت شده است"
          sx={{ fontWeight: 800 }}
        />
        <Chip
          color="success"
          variant="outlined"
          label={existingSupplierCode}
          title="کد فروشنده تأییدشده دیجی‌کالا"
          sx={{ fontFamily: 'monospace', direction: 'ltr' }}
        />
      </Stack>
    );
  }
  if (siteSupplierCode) {
    return (
      <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
        <Chip
          color="info"
          label={siteSupplierCode}
          title="کد مرکزی سایت؛ هنوز در دیجی‌کالا ثبت نشده است"
        />
        <IconButton
          color="info"
          disabled={loading}
          onClick={onCopySiteCode}
          aria-label="کپی کد سایت"
        >
          <ContentCopyRounded fontSize="small" />
        </IconButton>
      </Stack>
    );
  }
  return (
    <>
      <Chip
        color="warning"
        variant={isActiveCodeRow ? 'filled' : 'outlined'}
        label={accountingCode || 'کد رزرو نشده'}
      />
      <IconButton
        color={isActiveCodeRow ? 'success' : 'default'}
        disabled={loading || !accountingCode}
        onClick={onCopyAccountingCode}
      >
        <ContentCopyRounded />
      </IconButton>
    </>
  );
}
