import { notifyBaleInventoryAdminAlert } from '@/lib/bale';

type AdminInventoryAlertInput = {
  title: string;
  lines: string[];
  dedupeKey: string;
  payloadSummary?: string;
};

export function notifyAdminInventoryAlertLater(input: AdminInventoryAlertInput): void {
  if (process.env.NODE_ENV === 'test') return;
  notifyBaleInventoryAdminAlert(input).catch((error) => {
    console.warn('Bale inventory admin alert failed', error);
  });
}
