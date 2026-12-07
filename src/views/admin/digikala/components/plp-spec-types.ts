export interface PlpItem {
  promotion_id?: number;
  id?: number;
  title?: string;
  platform?: string;
  link?: string;
  status?: string;
  start_at?: string;
  end_at?: string;
  isadplp?: boolean;
  variants_count?: number;
  total_discount?: number;
}

export interface PlpVariant {
  imagelink?: string;
  productid?: number;
  productlink?: string;
  productvariantid?: number;
  productvarianttitle?: string;
  producttitle?: string;
  categorytitle?: string;
  supplycategorytitle?: string;
  sellingprice?: number;
  rrpprice?: number;
  lastweekproductviewcount?: number;
  lastweeksalescount?: number;
}

export interface PlpFilters {
  search: string;
  /** Comma-separated `search[statuses]`: approved, active, ended. */
  statuses: string;
  isAdPlp: '' | 'true' | 'false';
}

export const DEFAULT_PLP_FILTERS: PlpFilters = { search: '', statuses: '', isAdPlp: '' };

export const PLP_STATUS_LABELS: Record<string, string> = {
  approved: 'تأییدشده',
  active: 'فعال',
  ended: 'پایان‌یافته',
};

export const PLP_STATUSES = ['approved', 'active', 'ended'];
