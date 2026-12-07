import { buildAdminMetadata } from '@/lib/admin-metadata';
import AuditLogsView from '@/views/admin/audit-logs';

const PAGE_TITLE = 'فعالیت کاربران';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return <AuditLogsView />;
}
