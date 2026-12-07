import { buildAdminMetadata } from '@/lib/admin-metadata';
import LabelsView from '@/views/admin/labels';

const PAGE_TITLE = 'لیبل و بارکد';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <LabelsView />;
}
