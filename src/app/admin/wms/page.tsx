import WmsAdminView from './wms-admin-view';
import { buildAdminMetadata } from '@/lib/admin-metadata';

const PAGE_TITLE = 'WMS | مدیریت انبار';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <WmsAdminView />;
}
