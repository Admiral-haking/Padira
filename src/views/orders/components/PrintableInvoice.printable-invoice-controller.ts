import type { Invoice, SiteInfo } from '../orders-types';

export function usePrintableInvoiceController({
  order,
  siteInfo,
}: {
  order: Invoice | null;
  siteInfo: SiteInfo;
}) {
  return { order, siteInfo };
}
