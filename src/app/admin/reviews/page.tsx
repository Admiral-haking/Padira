import ReviewsAdminView from '@/views/admin/reviews';
import { buildAdminMetadata } from '@/lib/admin-metadata';

export async function generateMetadata() {
  return buildAdminMetadata('مدیریت نظرات خریداران');
}

export default async function Page() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
      <ReviewsAdminView />
    </div>
  );
}
