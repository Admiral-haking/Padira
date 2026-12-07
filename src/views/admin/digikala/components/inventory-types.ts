import type { DgkInventoryResponse } from '@/services/digikala/inventory';

export type InventoryItem = DgkInventoryResponse['items'][number];
