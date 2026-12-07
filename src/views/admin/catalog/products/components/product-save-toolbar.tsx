'use client';

import { Button, CircularProgress, Stack, TextField } from '@mui/material';

type ProductSaveToolbarProps = {
  source: string;
  copying: boolean;
  importing: boolean;
  submitting: boolean;
  onSourceChange: (value: string) => void;
  onCopyPrompt: () => void;
  onManualImport: () => void;
};

export function ProductSaveToolbar({
  source,
  copying,
  importing,
  submitting,
  onSourceChange,
  onCopyPrompt,
  onManualImport,
}: ProductSaveToolbarProps) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems="stretch">
      <TextField
        size="small"
        value={source}
        onChange={(event) => onSourceChange(event.target.value)}
        placeholder="لینک یا کد دیجی‌کالا؛ مثال: 18041103"
        aria-label="لینک یا کد محصول دیجی‌کالا"
        sx={{ minWidth: { sm: 320 } }}
      />
      <Button
        type="button"
        variant="outlined"
        disabled={copying || !source.trim()}
        onClick={onCopyPrompt}
        startIcon={copying ? <CircularProgress size={18} /> : null}
      >
        {copying ? 'در حال خواندن…' : 'کپی پرامپت کامل'}
      </Button>
      <Button
        type="button"
        variant="outlined"
        color="success"
        disabled={importing || !source.trim()}
        onClick={onManualImport}
        startIcon={importing ? <CircularProgress size={18} /> : null}
      >
        {importing ? 'در حال ورود دستی…' : 'ورود دستی بدون هوش مصنوعی'}
      </Button>
      <Button
        type="submit"
        variant="contained"
        disabled={submitting}
        startIcon={submitting ? <CircularProgress size={20} /> : null}
      >
        ذخیره محصول
      </Button>
    </Stack>
  );
}
