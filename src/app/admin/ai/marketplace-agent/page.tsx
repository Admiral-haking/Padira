import { buildAdminMetadata } from '@/lib/admin-metadata';
import MarketplaceAgentView from '@/views/admin/ai/MarketplaceAgentView';

export async function generateMetadata() {
  return buildAdminMetadata('دستیار ساخت محصول مارکت‌پلیس');
}

export default function MarketplaceAgentPage() {
  return <MarketplaceAgentView />;
}
