import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

import AppPagination from '@/components/search/pagination';
import { loadSiteInfo } from '@/lib/cache';

import { loadBlogIndex, type BlogViewSearchParams } from './data';
import BlogHero from './components/hero';
import BlogCategoryFilter from './components/category-filter';
import BlogPostGrid from './components/post-grid';

type BlogViewProps = {
  searchParams: BlogViewSearchParams;
};

export default async function BlogView({ searchParams }: BlogViewProps) {
  const [data, siteInfo] = await Promise.all([loadBlogIndex(searchParams), loadSiteInfo()]);
  const highlightFirst = data.page === 1;

  let heroTitle: string | undefined;
  let heroSubtitle: string | undefined;

  if (siteInfo?.customData && typeof siteInfo.customData === 'object') {
    const blogRaw = (siteInfo.customData as Record<string, unknown>)['blog'];
    if (blogRaw && typeof blogRaw === 'object') {
      const blogData = blogRaw as Record<string, unknown>;
      const rawTitle = blogData['title'];
      const rawSubtitle = blogData['subtitle'];
      if (typeof rawTitle === 'string') heroTitle = rawTitle;
      if (typeof rawSubtitle === 'string') heroSubtitle = rawSubtitle;
    }
  }

  const resultDescription = (() => {
    if (data.searchTerm && data.selectedCategory) {
      return 'جست‌وجوی "' + data.searchTerm + '" در دسته‌بندی «' + data.selectedCategory.name + '»';
    }
    if (data.searchTerm) return 'نتایج برای "' + data.searchTerm + '"';
    if (data.selectedCategory) return 'نمایش مقالات دسته «' + data.selectedCategory.name + '»';
    return 'آخرین مقاله‌های قنادی';
  })();

  return (
    <main className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-4 md:py-7">
      <div className="space-y-5 md:space-y-7">
        <BlogHero
          searchTerm={data.searchTerm}
          selectedCategory={data.selectedCategory}
          total={data.total}
          allCount={data.allPostsCount}
          heroTitle={heroTitle}
          heroSubtitle={heroSubtitle}
          title={siteInfo?.appName}
        />

        <Card className="gap-0 rounded-2xl border-border bg-card p-4 shadow-none md:p-6">
          <div className="space-y-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center">
              <h2 className="text-base font-bold text-foreground">دسته‌بندی‌ها</h2>
              <div aria-hidden="true" className="hidden h-5 border-s md:block" />
              <p className="text-sm text-muted-foreground">
                موضوعی را انتخاب کنید تا راهنمای موردنظرتان را پیدا کنید.
              </p>
            </div>
            <BlogCategoryFilter
              categories={data.categories}
              selectedCategory={data.selectedCategory}
              searchParams={searchParams}
              allCount={data.allPostsCount}
            />
          </div>
        </Card>

        <section aria-label="فهرست مقاله‌ها" className="space-y-3">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
            <p className="text-sm text-muted-foreground">{resultDescription}</p>
          </div>
          <BlogPostGrid
            posts={data.posts}
            highlightFirst={highlightFirst}
            emptyMessage="مقاله‌ای با این شرایط پیدا نکردیم."
            emptyHref={data.searchTerm || data.selectedCategory ? '/blog' : undefined}
          />
        </section>

        {data.pages > 1 ? (
          <>
            <Separator />
            <div className="flex justify-center">
              <AppPagination page={data.page} pages={data.pages} />
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}
