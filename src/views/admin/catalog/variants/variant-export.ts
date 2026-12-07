export type VariantExportFormat = 'csv' | 'xlsx';

export function buildVariantExportUrl(ids: string[], format: VariantExportFormat = 'csv') {
  const query = new URLSearchParams({ ids: ids.join(',') });
  if (format === 'xlsx') query.set('format', 'xlsx');
  return `/api/admin/catalog/variants/bulk?${query.toString()}`;
}
