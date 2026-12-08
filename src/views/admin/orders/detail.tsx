'use client';
import { useInvoiceDetailViewController } from './detail.invoice-detail-view-controller';
import { renderInvoiceDetailView } from './detail.invoice-detail-view-view';

export interface InvoiceDetailProps {
  invoiceId: string;
}

export default function InvoiceDetailView({ invoiceId }: InvoiceDetailProps) {
  const model = useInvoiceDetailViewController({ invoiceId });
  return renderInvoiceDetailView(model);
}
