import { buildAdminMetadata } from '@/lib/admin-metadata';
import MarketplaceProductCreationView from '@/views/admin/marketplace-product-creation';

export async function generateMetadata() {
  return buildAdminMetadata('ثبت کالای جدید در مارکت‌پلیس');
}
export default function Page() {
  return <MarketplaceProductCreationView />;
}
