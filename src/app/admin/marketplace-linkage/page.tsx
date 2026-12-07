import { buildAdminMetadata } from '@/lib/admin-metadata';
import MarketplaceLinkageView from '@/views/admin/marketplace-linkage';

const PAGE_TITLE = 'کنترل اتصال مارکت‌پلیس‌ها';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <MarketplaceLinkageView />;
}
