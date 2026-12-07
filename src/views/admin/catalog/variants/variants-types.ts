import { VariantResponse } from './type';

export type VariantBulkPreviewItem = {
  id: string;
  title?: string;
  status: string;
  reason?: string;
  before: unknown;
  after: unknown;
};

export type Props = {
  onSelect?: (v: VariantResponse) => void;
  search?: string;
};

export type WithPage<T> = {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};
