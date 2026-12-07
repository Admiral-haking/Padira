import { buildAdminMetadata } from '@/lib/admin-metadata';
import NotificationFlowsView from '@/views/admin/notification-flows';

const PAGE_TITLE = 'فلوهای اعلان رفتاری';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <NotificationFlowsView />;
}
