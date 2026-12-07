import type { Metadata } from 'next';
import Link from 'next/link';

import { getTorobV3ProductsByPage } from '@/services/torob/product-feed';
import {
  buildTorobCatalogPagePath,
  getTorobCatalogNavigation,
  getTorobCatalogPage,
} from '@/services/torob/public-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type SearchParams = Promise<{ page?: string | string[] | undefined }>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const { page: rawPage } = await searchParams;
  const page = getTorobCatalogPage(rawPage);

  return {
    title: page === 1 ? 'فهرست محصولات | پادیرا' : `فهرست محصولات، صفحه ${page}`,
    description:
      'فهرست عمومی و صفحه‌بندی‌شدهٔ محصولات فعال فروشگاه برای دریافت مطمئن اطلاعات توسط ترب.',
    alternates: { canonical: buildTorobCatalogPagePath(page) },
    robots: { index: true, follow: true },
  };
}

export default async function TorobProductCatalogPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { page: rawPage } = await searchParams;
  const page = getTorobCatalogPage(rawPage);
  const result = await getTorobV3ProductsByPage(page, 'date_added_desc');
  const totalPages = Math.max(1, result.max_pages);
  const navigation = getTorobCatalogNavigation(page, totalPages);

  return (
    <main dir="rtl" style={{ margin: '0 auto', maxWidth: 960, padding: '32px 20px' }}>
      <header>
        <h1>فهرست محصولات فروشگاه</h1>
        <p>فهرست عمومی محصولات فعال فروشگاه برای دریافت مطمئن اطلاعات توسط ترب.</p>
        <p>
          آدرس رسمی API ترب برای ثبت در پنل ترب:{' '}
          <code>http://62.3.41.87/torob_api/v3/products</code>
        </p>
        <p>این صفحه فقط فهرست HTML قابل‌خزش است و جایگزین API رسمی ترب نیست.</p>
        <p>
          صفحهٔ {page} از {totalPages}؛ مجموع {result.total} محصول
        </p>
      </header>

      <nav
        aria-label="صفحه‌های فهرست محصولات"
        style={{ display: 'flex', gap: 16, margin: '24px 0' }}
      >
        {navigation.previous ? <Link href={navigation.previous}>صفحهٔ قبل</Link> : null}
        {navigation.next ? <Link href={navigation.next}>صفحهٔ بعد</Link> : null}
      </nav>

      <ol>
        {result.products.map((product) => (
          <li key={product.page_unique} style={{ marginBottom: 12 }}>
            <a href={product.page_url}>{product.title}</a>
          </li>
        ))}
      </ol>

      <nav aria-label="صفحه‌های فهرست محصولات" style={{ display: 'flex', gap: 16, marginTop: 24 }}>
        {navigation.previous ? <Link href={navigation.previous}>صفحهٔ قبل</Link> : null}
        {navigation.next ? <Link href={navigation.next}>صفحهٔ بعد</Link> : null}
      </nav>
    </main>
  );
}
