import { SiteInfoDocument } from '@/business/model-access/settings/SiteInfo';
import { Box } from '@mui/material';
import StoreCategoryCircles from '@/views/store/components/StoreCategoryCircles';
import { loadRootCategories } from '@/views/store/data';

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
  if (categories.length === 0) return null;

  return (
    <Box component="section" id="home-categories" sx={{ mb: { lg: -1 } }}>
      <StoreCategoryCircles items={categories} ariaLabel="دسته‌بندی‌های فروشگاه" home />
    </Box>
  );
}
