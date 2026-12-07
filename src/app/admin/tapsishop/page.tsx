import { buildAdminMetadata } from '@/lib/admin-metadata';
import TapsiShopView from '@/views/admin/tapsishop';

export async function generateMetadata() {
  return buildAdminMetadata('تپسی‌شاپ');
}

export default function Page() {
  return <TapsiShopView />;
}
