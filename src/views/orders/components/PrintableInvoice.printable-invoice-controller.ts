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

export function usePrintableInvoiceController({
  order,
  siteInfo,
}: {
  order: Invoice | null;
  siteInfo: SiteInfo;
}) {
  return { order, siteInfo };
}
