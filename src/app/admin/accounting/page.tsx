import AccountingView from '@/views/admin/accounting';
import { buildAdminMetadata } from '@/lib/admin-metadata';

const PAGE_TITLE = 'حسابداری';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-[1536px] px-4 sm:px-6">
      <AccountingView />
    </div>
  );
}
