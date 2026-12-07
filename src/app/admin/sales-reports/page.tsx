import SalesReportsAdminView from '@/views/admin/sales-reports';
import { buildAdminMetadata } from '@/lib/admin-metadata';

const PAGE_TITLE = 'گزارش فروش کالاها';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function SalesReportsPage() {
  return <SalesReportsAdminView />;
}
