import BrandAdminView from '@/views/admin/brand';
import { buildAdminMetadata } from '@/lib/admin-metadata';

const PAGE_TITLE = 'برندها';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <BrandAdminView />;
}
