import { Alert } from '@mui/material';
import type { MarketplaceCategoryTheme } from './product-creation-contract';

export function ProductCreationVariantGuidance({ theme }: { theme: MarketplaceCategoryTheme }) {
  const message =
    theme === 'colored'
      ? 'این دسته رنگی است: شناسه رنگ باید از گزینهٔ واقعی مقصد باشد.'
      : theme === 'sized'
        ? 'این دسته سایزبندی است: شناسه سایز و در صورت اعلام مقصد، راهنمای سایز هر واریانت لازم است.'
        : 'این دسته رنگ و سایز مقصد ندارد؛ از ساختن شناسهٔ ساختگی برای واریانت خودداری کنید.';
  return (
    <Alert severity="info" icon={false} sx={{ py: 0.75 }}>
      {message}
    </Alert>
  );
}
