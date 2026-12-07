'use client';

import { useTransactionsController } from './TransactionsPanel.transactions-controller';
import { renderTransactionsPanel } from './TransactionsPanel.transactions-view';

export default function TransactionsPanel({ vendorId }: { vendorId: string }) {
  const model = useTransactionsController({ vendorId });
  return renderTransactionsPanel(model);
}
