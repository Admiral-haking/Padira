import { buildAdminMetadata } from '@/lib/admin-metadata';
import CampaignLinksView from '@/views/admin/campaign-links';

export async function generateMetadata() {
  return buildAdminMetadata('لینک خرید کمپین');
}

export default function Page() {
  return <CampaignLinksView />;
}
