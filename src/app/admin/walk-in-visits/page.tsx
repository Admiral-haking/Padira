import { buildAdminMetadata } from '@/lib/admin-metadata';
import WalkInVisitsView from '@/views/admin/walk-in-visits';

const PAGE_TITLE = 'شماره مشتریان حضوری';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <WalkInVisitsView />;
}
