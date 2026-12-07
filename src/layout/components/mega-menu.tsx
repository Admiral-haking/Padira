'use client';

import type { CategoryDocument } from '@/business/model-access/catalog/Category';
import { useMegaMenuController } from './mega-menu.mega-menu-controller';
import { renderMegaMenu } from './mega-menu.mega-menu-view';

export type MegaMenuBrand = { name: string; count: number };

export type Props = {
  categories: CategoryDocument[];
  brands?: MegaMenuBrand[];
};

export default function MegaMenu({ categories, brands = [] }: Props) {
  const model = useMegaMenuController({ categories, brands });
  return renderMegaMenu(model);
}
