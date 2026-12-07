export type VariantResyncReportItem = {
  id: string;
  title: string;
  ok: boolean;
  pending: boolean;
  jobId?: string;
  error?: string;
  status?: string;
  attempts?: number;
  progress?: { total?: number; completed?: number; succeeded?: number; failed?: number };
  updatedAt?: string;
  targets?: Array<{
    service: string;
    vendorId: string;
    barcode: string;
    status: string;
    attempts?: number;
    expectedStock?: number;
    observedStock?: number;
    error?: string;
  }>;
};
export type VariantBulkJobState = {
  id: string;
  status: string;
  progress?: { total?: number; completed?: number; succeeded?: number; failed?: number };
};
export type VariantBulkApplyReport = {
  succeeded: number;
  partial: number;
  failed: Array<{ id: string; error?: string }>;
};
