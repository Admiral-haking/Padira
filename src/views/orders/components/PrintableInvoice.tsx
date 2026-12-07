import { usePrintableInvoiceController } from './PrintableInvoice.printable-invoice-controller';
import { renderPrintableInvoice } from './PrintableInvoice.printable-invoice-view';
import { Box, Typography } from '@mui/material';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';

import type { Invoice, SiteInfo } from '../orders-types';
import {
  cleanVariantSummary,
  formatDateTime,
  formatPrice,
  getLineImageSrc,
  getPaymentGatewayLabel,
  stringifyId,
  tomanFormatter,
} from '../orders-helpers';

// NOTE: This is a printable A4 document rendered off-screen for react-to-print.
// Colors are intentionally fixed (white paper / dark ink) and must NOT use theme
// palette vars — those would adapt to dark mode and print dark-on-dark.
export default function PrintableInvoice({
  order,
  siteInfo,
}: {
  order: Invoice | null;
  siteInfo: SiteInfo;
}) {
  const model = usePrintableInvoiceController({ order, siteInfo });
  return renderPrintableInvoice(model);
}
