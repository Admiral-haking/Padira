import { buildAdminMetadata } from '@/lib/admin-metadata';
import InventoryRiskView from '@/views/admin/inventory-risk';

const PAGE_TITLE = 'ریسک موجودی';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <InventoryRiskView />;
}
