import SlideAdminView from '@/views/admin/slide';
import { buildAdminMetadata } from '@/lib/admin-metadata';

const PAGE_TITLE = 'اسلایدها';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6">
      <SlideAdminView />
    </div>
  );
}
