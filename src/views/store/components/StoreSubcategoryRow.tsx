import type { StoreCategoryContext } from '../data';
import StoreCategoryCircles from './StoreCategoryCircles';

/**
 * Subcategory nav for a category listing page.
 *
 * A thin adapter over `StoreCategoryCircles`: it derives the "up one level"
 * entry from the breadcrumb trail and hands the children over. The circle
 * rendering itself is shared with the /store landing page so both surfaces stay
 * identical.
 */
export default function StoreSubcategoryRow({ category }: { category: StoreCategoryContext }) {
  const parent =
    category.breadcrumbs.length > 1 ? category.breadcrumbs[category.breadcrumbs.length - 2] : null;

  return <StoreCategoryCircles items={category.children} parent={parent} ariaLabel="زیردسته‌ها" />;
}
