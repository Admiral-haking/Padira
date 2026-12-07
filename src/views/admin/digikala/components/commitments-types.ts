export interface CommitmentStock {
  warehouse?: number;
  supply?: number;
  onTheWay?: number;
  stock?: number;
}

export interface CommitmentStats {
  nextDays?: number;
  today?: number;
  delayed?: number;
  all?: number;
  effective?: number;
}

export interface CommitmentItem {
  variantId?: number;
  sellerId?: number;
  brandId?: number;
  productId?: number;
  categoryId?: number;
  natureId?: number;
  natureLabel?: string;
  titleFa?: string;
  supplierCode?: string;
  stock?: CommitmentStock;
  orders?: number;
  commitment?: CommitmentStats;
  onTheWay?: number;
  product_image?: string;
  product_link?: string;
  adverg_url?: string;
}

export interface CommitmentsFilters {
  search: string;
  /** `search[is_effective]` — active commitments relevant to today's orders. */
  effectiveOnly: boolean;
  /** Comma-separated shipping nature ids (1 small, 2 medium, 3 heavy). */
  natureIds: string;
  /** `search[to_commitment_date]` — `YYYY-MM-DD`. */
  toDate: string;
  sort: 'variant_id' | 'commitment_count';
  order: 'asc' | 'desc';
}

export const DEFAULT_COMMITMENT_FILTERS: CommitmentsFilters = {
  search: '',
  effectiveOnly: true,
  natureIds: '',
  toDate: '',
  sort: 'commitment_count',
  order: 'desc',
};

export const NATURE_LABELS: Record<string, string> = {
  '1': 'کوچک',
  '2': 'متوسط',
  '3': 'سنگین',
};

export const SORT_LABELS: Record<CommitmentsFilters['sort'], string> = {
  variant_id: 'شناسه تنوع',
  commitment_count: 'تعداد تعهد',
};

export type CommitmentsPayload = {
  pager?: { page?: number; total_pages?: number; total_rows?: number };
  items?: { items?: CommitmentItem[] };
};
