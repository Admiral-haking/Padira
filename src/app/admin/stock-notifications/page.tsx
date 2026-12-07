import { buildAdminMetadata } from '@/lib/admin-metadata';
import StockNotificationsView from '@/views/admin/stock-notifications';

const PAGE_TITLE = 'درخواست‌های اطلاع موجودی';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <StockNotificationsView />;
}
