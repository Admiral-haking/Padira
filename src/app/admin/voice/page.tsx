import { buildAdminMetadata } from '@/lib/admin-metadata';
import VoiceCenterView from '@/views/admin/voice';

export async function generateMetadata() {
  return buildAdminMetadata('مرکز تماس');
}

export default function Page() {
  return <VoiceCenterView />;
}
