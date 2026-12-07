import { loadCategoryTree } from '@/lib/cache';
import MobileBottomNavClient from './mobile-bottom-nav.client';

export default async function MobileBottomNav() {
  const categories = await loadCategoryTree();
  const serialized = JSON.parse(JSON.stringify(categories as never));

  return <MobileBottomNavClient categories={serialized} />;
}
