import { buildAdminMetadata } from '@/lib/admin-metadata';
import { VariantsView } from '@/views/admin/catalog/variants';

const PAGE_TITLE = 'مدیریت تنوع';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

type PageProps = { searchParams: Promise<{ q?: string | string[] }> };

/** Preserve barcode/SKU links from labels, WMS and reconciliation screens. */
export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  const q = Array.isArray(params.q) ? params.q[0] : params.q;
  return <VariantsView search={q ?? ''} />;
}
