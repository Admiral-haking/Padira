import { buildAdminMetadata } from '@/lib/admin-metadata';
import FaratamasView from '@/views/admin/faratamas';

export async function generateMetadata() {
  return buildAdminMetadata('گزارش تماس فراتماس');
}

export default function Page() {
  return <FaratamasView />;
}
