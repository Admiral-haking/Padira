import SeoAdminView from './seo-admin-view';
import { buildAdminMetadata } from '@/lib/admin-metadata';

const PAGE_TITLE = 'موتور سئوی خودکار';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <SeoAdminView />;
}
