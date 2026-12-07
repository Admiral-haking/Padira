'use client';

import StatusBadge from '@/components/admin/status-badge';

import { STATUS_LABELS, STATUS_TONES, type InvoiceStatus } from '../constants';

interface StatusChipProps {
  status: InvoiceStatus;
  size?: 'small' | 'medium';
}

export default function StatusChip({ status, size = 'small' }: StatusChipProps) {
  return <StatusBadge tone={STATUS_TONES[status]} label={STATUS_LABELS[status]} size={size} />;
}
