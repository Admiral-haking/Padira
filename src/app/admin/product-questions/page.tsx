import ProductQuestionsAdminView from '@/views/admin/product-questions';
import { buildAdminMetadata } from '@/lib/admin-metadata';

export async function generateMetadata() {
  return buildAdminMetadata('مدیریت پرسش و پاسخ محصولات');
}

export default async function Page() {
  return <ProductQuestionsAdminView />;
}
