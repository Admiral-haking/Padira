export const PRODUCT_BULK_STATUS_ACTIONS = [
  { status: 'active', label: 'فعال‌سازی گروهی', variant: 'contained', color: 'secondary' },
  { status: 'draft', label: 'پیش‌نویس گروهی', variant: 'outlined', color: 'inherit' },
  { status: 'archived', label: 'آرشیو گروهی', variant: 'outlined', color: 'error' },
] as const;

export type ProductBulkStatus = (typeof PRODUCT_BULK_STATUS_ACTIONS)[number]['status'];
