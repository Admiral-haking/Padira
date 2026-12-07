import ProductsAdminView from '@/views/admin/catalog/products';
import { buildAdminMetadata } from '@/lib/admin-metadata';

const PAGE_TITLE = 'مدیریت محصولات';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

// No `Container` here: the view renders its own `AdminPage`, and wrapping that
// in a second `maxWidth="lg"` container let the outer one clamp the page while
// the inner `xl` did nothing but add a second set of gutters.
export default function Page() {
  return <ProductsAdminView />;
}
