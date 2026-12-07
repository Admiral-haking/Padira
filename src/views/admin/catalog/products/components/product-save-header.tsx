import { Alert, Button, Stack, Typography } from '@mui/material';

import { ProductSaveToolbar } from './product-save-toolbar';

type ProductSaveHeaderProps = {
  editing: boolean;
  source: string;
  copying: boolean;
  importing: boolean;
  submitting: boolean;
  formError?: string | null;
  onSourceChange: (value: string) => void;
  onCopyPrompt: () => void;
  onManualImport: () => void;
  onResolveError: () => void;
};

export function ProductSaveHeader({
  editing,
  source,
  copying,
  importing,
  submitting,
  formError,
  onSourceChange,
  onCopyPrompt,
  onManualImport,
  onResolveError,
}: ProductSaveHeaderProps) {
  return (
    <>
      <Stack
        gap={2}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
        direction={{ xs: 'column', md: 'row' }}
      >
        <Typography variant="h4">{editing ? 'ویرایش محصول' : 'ایجاد محصول جدید'}</Typography>
        <ProductSaveToolbar
          source={source}
          copying={copying}
          importing={importing}
          submitting={submitting}
          onSourceChange={onSourceChange}
          onCopyPrompt={onCopyPrompt}
          onManualImport={onManualImport}
        />
      </Stack>

      <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
        با «ورود دستی» اطلاعات واقعی محصول، واریانت‌ها و تصاویر مستقیماً در فرم قرار می‌گیرد؛ این
        مسیر به سرویس هوش مصنوعی وابسته نیست و قبل از ذخیره قابل ویرایش است.
      </Typography>

      {formError ? (
        <Alert
          severity="error"
          action={<Button onClick={onResolveError}>حل مشکل با هوش مصنوعی</Button>}
        >
          {formError}
        </Alert>
      ) : null}
    </>
  );
}
