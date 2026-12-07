import { buildAdminMetadata } from '@/lib/admin-metadata';
import InventoryEventsView from '@/views/admin/inventory-events';

const PAGE_TITLE = 'تاریخچه موجودی';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default async function Page({ params }: { params: Promise<{ variantId: string }> }) {
  const { variantId } = await params;
  return <InventoryEventsView variantId={variantId} />;
}
