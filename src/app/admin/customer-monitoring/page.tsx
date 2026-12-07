import { buildAdminMetadata } from '@/lib/admin-metadata';
import CustomerMonitoringView from '@/views/admin/customer-monitoring';

const PAGE_TITLE = 'مانیتورینگ مشتریان';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <CustomerMonitoringView />;
}
