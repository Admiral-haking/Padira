import { SiteInfoDocument } from '@/business/model-access/settings/SiteInfo';
import StoreCategoryCircles from '@/views/store/components/StoreCategoryCircles';
import { loadRootCategories } from '@/views/store/data';
import { PADIRA_DEMO_CATALOG_ENABLED } from '@/content/padira-demo-content';
import { DemoCategoryPreview } from './demo-catalog-preview';

/**
 * Root categories on the homepage.
 *
 * Uses the same circular row as `/store` and the category pages instead of the
 * bespoke 2/3/4/7-column card grid it had before: one presentation of a category
 * across the whole site, and one scrollable line rather than a block that pushed
 * every product below the fold.
 */
export default async function Categories({ siteInfo: _siteInfo }: { siteInfo: SiteInfoDocument }) {
  const categories = await loadRootCategories();
  if (categories.length === 0) {
    return PADIRA_DEMO_CATALOG_ENABLED ? <DemoCategoryPreview /> : null;
  }

  return (
    <section id="home-categories" className="lg:-mb-2">
      <StoreCategoryCircles items={categories} ariaLabel="دسته‌بندی‌های فروشگاه" home />
    </section>
  );
}
