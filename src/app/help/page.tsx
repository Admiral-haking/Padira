import type { Metadata } from 'next';
import HelpView from '@/views/help';

export const metadata: Metadata = { title: 'مرکز راهنمای فروشگاه' };

export default function Page() {
  return <HelpView />;
}
