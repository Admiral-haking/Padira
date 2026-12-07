import { buildAdminMetadata } from '@/lib/admin-metadata';
import BaleAdminView from '@/views/admin/bale';

const PAGE_TITLE = 'مدیریت ربات بله';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <BaleAdminView />;
}
